const { PDFDocument, rgb, StandardFonts } = require('pdf-lib');

// Enhanced text sanitization for PDF generation
function sanitizeTextForPDF(text) {
    if (!text) return '';
    
    return String(text)
        // Replace currency symbols
        .replace(/₹/g, 'Rs.')
        .replace(/\$/g, 'USD')
        .replace(/€/g, 'EUR')
        .replace(/£/g, 'GBP')
        // Remove all emojis and symbols
        .replace(/[\u{1F600}-\u{1F64F}]/gu, '') // Emoticons
        .replace(/[\u{1F300}-\u{1F5FF}]/gu, '') // Misc Symbols and Pictographs
        .replace(/[\u{1F680}-\u{1F6FF}]/gu, '') // Transport and Map
        .replace(/[\u{1F1E0}-\u{1F1FF}]/gu, '') // Regional indicators
        .replace(/[\u{2600}-\u{26FF}]/gu, '')   // Miscellaneous symbols
        .replace(/[\u{2700}-\u{27BF}]/gu, '')   // Dingbats
        // Remove other problematic Unicode ranges
        .replace(/[\u{0080}-\u{FFFF}]/gu, (match) => {
            // Keep common punctuation and some extended ASCII
            const code = match.charCodeAt(0);
            if ((code >= 0x00A0 && code <= 0x00FF) || // Latin-1 Supplement
                (code >= 0x2010 && code <= 0x2015) || // Dashes
                (code >= 0x2018 && code <= 0x201F)) { // Quotes
                return match;
            }
            return '';
        })
        // Keep only safe ASCII printable characters
        .replace(/[^\x20-\x7E\u00A0-\u00FF]/g, '')
        // Remove control characters
        .replace(/[\u0000-\u001F\u007F-\u009F]/g, '')
        .trim();
}

// Format currency for PDF display
function formatCurrency(amount) {
    if (!amount || isNaN(amount)) return 'Rs.0.00';
    return `Rs.${parseFloat(amount).toFixed(2)}`;
}

async function generateInvoicePDF(invoice, lineItems, settings) {
    try {
        // Create PDF document
        const pdfDoc = await PDFDocument.create();
        let page = pdfDoc.addPage([595, 842]); // A4 size
        const font = await pdfDoc.embedFont(StandardFonts.Helvetica);
        const boldFont = await pdfDoc.embedFont(StandardFonts.HelveticaBold);

        // Try to load company logo if available
        let logoImage = null;
        let signatureImage = null;
        let stampImage = null;
        
        try {
            const fs = require('fs');
            const path = require('path');
            
            // Try to load logo
            const logoPath = path.join(__dirname, '../uploads/logo.png');
            if (fs.existsSync(logoPath)) {
                const logoBytes = fs.readFileSync(logoPath);
                logoImage = await pdfDoc.embedPng(logoBytes);
            }
            
            // Load signature from database path
            if (settings.signature_path) {
                const signaturePath = path.join(__dirname, '..', settings.signature_path);
                if (fs.existsSync(signaturePath)) {
                    const signatureBytes = fs.readFileSync(signaturePath);
                    try {
                        signatureImage = await pdfDoc.embedPng(signatureBytes);
                        console.log('✅ Signature loaded from:', settings.signature_path);
                    } catch (e) {
                        try {
                            signatureImage = await pdfDoc.embedJpg(signatureBytes);
                            console.log('✅ Signature loaded as JPG from:', settings.signature_path);
                        } catch (e2) {
                            console.log('❌ Could not load signature:', settings.signature_path);
                        }
                    }
                }
            }
            
            // Load stamp from database path
            if (settings.stamp_path) {
                const stampPath = path.join(__dirname, '..', settings.stamp_path);
                if (fs.existsSync(stampPath)) {
                    const stampBytes = fs.readFileSync(stampPath);
                    try {
                        stampImage = await pdfDoc.embedPng(stampBytes);
                        console.log('✅ Stamp loaded from:', settings.stamp_path);
                    } catch (e) {
                        try {
                            stampImage = await pdfDoc.embedJpg(stampBytes);
                            console.log('✅ Stamp loaded as JPG from:', settings.stamp_path);
                        } catch (e2) {
                            console.log('❌ Could not load stamp:', settings.stamp_path);
                        }
                    }
                }
            }
        } catch (error) {
            console.log('Error loading images:', error.message);
        }

        const { width, height } = page.getSize();
        let yPosition = height - 40;
        const marginBottom = 50; // Minimum margin from bottom

        // Function to check if we need a new page
        function checkPageSpace(requiredSpace) {
            if (yPosition - requiredSpace < marginBottom) {
                page = pdfDoc.addPage([595, 842]);
                yPosition = height - 40;
                return true; // New page created
            }
            return false; // Same page
        }

        // Function to draw header on new pages
        function drawHeader() {
            // === CONTINUATION PAGE HEADER ===
            page.drawRectangle({
                x: 50,
                y: yPosition - 20,
                width: width - 100,
                height: 50, // Smaller header for continuation
                borderColor: rgb(0.2, 0.3, 0.7),
                borderWidth: 1,
                color: rgb(0.95, 0.97, 1),
            });

            // Add logo if available (smaller)
            if (logoImage) {
                const logoSize = 30;
                page.drawImage(logoImage, {
                    x: width - 100,
                    y: yPosition - 15,
                    width: logoSize,
                    height: logoSize,
                });
            }

            // Company name (smaller)
            page.drawText(sanitizeTextForPDF(settings.company_name || 'AKCHAYAA AGENCIES'), {
                x: 60,
                y: yPosition - 5,
                size: 16,
                font: boldFont,
                color: rgb(0.1, 0.2, 0.6),
            });

            // Invoice continuation title
            page.drawText('TAX INVOICE (Continued)', {
                x: 300,
                y: yPosition - 5,
                size: 12,
                font: boldFont,
                color: rgb(0.8, 0.1, 0.1),
            });

            // Add seller GST on continuation pages too
            if (settings.company_gst || settings.company_gst_number) {
                const gstNumber = settings.company_gst || settings.company_gst_number;
                page.drawText(sanitizeTextForPDF(`GSTIN: ${gstNumber}`), {
                    x: 60,
                    y: yPosition - 17,
                    size: 8,
                    font: boldFont,
                    color: rgb(0.1, 0.1, 0.1),
                });
            }

            yPosition -= 35; // Adjust position after header
        }

        // === FIRST PAGE HEADER SECTION ===
        page.drawRectangle({
            x: 50,
            y: yPosition - 30,
            width: width - 100,
            height: 80,
            borderColor: rgb(0.2, 0.3, 0.7),
            borderWidth: 2,
            color: rgb(0.95, 0.97, 1),
        });

        // Add logo if available
        if (logoImage) {
            const logoSize = 50;
            page.drawImage(logoImage, {
                x: width - 140,
                y: yPosition - 25,
                width: logoSize,
                height: logoSize,
            });
        }

        // Company name
        page.drawText(sanitizeTextForPDF(settings.company_name || 'AKCHAYAA AGENCIES'), {
            x: 60,
            y: yPosition,
            size: 24,
            font: boldFont,
            color: rgb(0.1, 0.2, 0.6),
        });

        // Invoice title
        page.drawText('TAX INVOICE', {
            x: 420,
            y: yPosition,
            size: 20,
            font: boldFont,
            color: rgb(0.8, 0.1, 0.1),
        });

        yPosition -= 25;

        // Company details
        if (settings.company_address) {
            page.drawText(sanitizeTextForPDF(`Address: ${settings.company_address}`), {
                x: 60,
                y: yPosition,
                size: 10,
                font: font,
                color: rgb(0.2, 0.2, 0.2),
            });
            yPosition -= 12;
        }

        // Enhanced contact info
        const contactInfo = [];
        if (settings.company_contact) contactInfo.push(`Phone: ${settings.company_contact}`);
        if (settings.company_email) contactInfo.push(`Email: ${settings.company_email}`);
        if (settings.company_website) contactInfo.push(`Website: ${settings.company_website}`);

        if (contactInfo.length > 0) {
            page.drawText(sanitizeTextForPDF(contactInfo.join(' | ')), {
                x: 60,
                y: yPosition,
                size: 9,
                font: font,
                color: rgb(0.3, 0.3, 0.3),
            });
            yPosition -= 12;
        }

        // Tax information - Enhanced seller GST display
        const taxInfo = [];
        if (settings.company_gst || settings.company_gst_number) {
            const gstNumber = settings.company_gst || settings.company_gst_number;
            taxInfo.push(`GSTIN: ${gstNumber}`);
        }
        if (settings.company_pan || settings.company_pan_number) {
            const panNumber = settings.company_pan || settings.company_pan_number;
            taxInfo.push(`PAN: ${panNumber}`);
        }
        if (settings.company_cin_number) taxInfo.push(`CIN: ${settings.company_cin_number}`);

        if (taxInfo.length > 0) {
            page.drawText(sanitizeTextForPDF(taxInfo.join(' | ')), {
                x: 60,
                y: yPosition,
                size: 10, // Increased size for better visibility
                font: boldFont,
                color: rgb(0.1, 0.1, 0.1),
            });
            yPosition -= 15; // Increased spacing
        }

        // Invoice details box
        const invBoxY = yPosition + 15;
        page.drawRectangle({
            x: 380,
            y: invBoxY - 45,
            width: 165,
            height: 50,
            borderColor: rgb(0.7, 0.7, 0.7),
            borderWidth: 1,
            color: rgb(0.98, 0.98, 0.98),
        });

        page.drawText(sanitizeTextForPDF(`Invoice #: ${invoice.invoice_number}`), {
            x: 390,
            y: invBoxY - 10,
            size: 10,
            font: boldFont,
            color: rgb(0, 0, 0),
        });

        page.drawText(sanitizeTextForPDF(`Date: ${new Date(invoice.generated_at).toLocaleDateString('en-IN')}`), {
            x: 390,
            y: invBoxY - 25,
            size: 9,
            font: font,
            color: rgb(0, 0, 0),
        });

        page.drawText(sanitizeTextForPDF(`Period: ${new Date(invoice.billing_period_start).toLocaleDateString('en-IN')} to ${new Date(invoice.billing_period_end).toLocaleDateString('en-IN')}`), {
            x: 390,
            y: invBoxY - 38,
            size: 8,
            font: font,
            color: rgb(0, 0, 0),
        });

        // === BILL TO SECTION ===
        yPosition = height - 150; // Reduced gap from 180 to 150
        page.drawText('BILL TO:', {
            x: 50,
            y: yPosition,
            size: 12,
            font: boldFont,
            color: rgb(0.1, 0.1, 0.1),
        });

        yPosition -= 20;
        page.drawRectangle({
            x: 50,
            y: yPosition - 85,
            width: 300,
            height: 95,
            borderColor: rgb(0.8, 0.8, 0.8),
            borderWidth: 1,
            color: rgb(0.99, 0.99, 0.99),
        });

        // Client name
        page.drawText(sanitizeTextForPDF(invoice.client_name || 'N/A'), {
            x: 60,
            y: yPosition - 10,
            size: 14,
            font: boldFont,
            color: rgb(0, 0, 0),
        });

        let billToY = yPosition - 25;

        // Contact person
        if (invoice.contact_person) {
            page.drawText(sanitizeTextForPDF(`Contact: ${invoice.contact_person}`), {
                x: 60,
                y: billToY,
                size: 9,
                font: font,
                color: rgb(0.3, 0.3, 0.3),
            });
            billToY -= 12;
        }

        // Client address
        if (invoice.client_address) {
            const addressLines = sanitizeTextForPDF(invoice.client_address).substring(0, 80).match(/.{1,35}/g) || [sanitizeTextForPDF(invoice.client_address)];
            for (const line of addressLines.slice(0, 2)) {
                page.drawText(line, {
                    x: 60,
                    y: billToY,
                    size: 9,
                    font: font,
                    color: rgb(0.2, 0.2, 0.2),
                });
                billToY -= 10;
            }
        }

        // Client GST number - using correct field name
        if (invoice.client_gstin) {
            page.drawText(sanitizeTextForPDF(`GST No: ${invoice.client_gstin}`), {
                x: 60,
                y: billToY - 5,
                size: 9,
                font: boldFont,
                color: rgb(0.1, 0.1, 0.8),
            });
        }

        // Phone/Email if available - using correct field names
        if (invoice.phone || invoice.client_email) {
            billToY -= 15;
            if (invoice.phone) {
                page.drawText(sanitizeTextForPDF(`Ph: ${invoice.phone}`), {
                    x: 60,
                    y: billToY,
                    size: 8,
                    font: font,
                    color: rgb(0.4, 0.4, 0.4),
                });
            }
            if (invoice.client_email) {
                page.drawText(sanitizeTextForPDF(`Email: ${invoice.client_email}`), {
                    x: invoice.phone ? 150 : 60,
                    y: billToY,
                    size: 8,
                    font: font,
                    color: rgb(0.4, 0.4, 0.4),
                });
            }
        }

        // === TABLE SECTION ===
        yPosition = height - 270; // Adjusted for reduced bill-to section gap
        
        // Check space for table header
        checkPageSpace(30);
        
        // Table header
        page.drawRectangle({
            x: 50,
            y: yPosition - 5,
            width: width - 100,
            height: 25,
            color: rgb(0.9, 0.9, 0.9),
            borderColor: rgb(0.7, 0.7, 0.7),
            borderWidth: 1,
        });

        // Column headers
        const headers = [
            { text: 'Mobile Number', x: 55 },
            { text: 'Plan', x: 150 },
            { text: 'Days', x: 225 },
            { text: 'Base', x: 255 },
            { text: 'Cess', x: 310 },
            { text: 'Addon', x: 355 },
            { text: 'CGST', x: 405 },
            { text: 'SGST', x: 450 },
            { text: 'Total', x: 495 }
        ];

        headers.forEach(header => {
            page.drawText(header.text, {
                x: header.x,
                y: yPosition + 5,
                size: 9,
                font: boldFont,
                color: rgb(0, 0, 0),
            });
        });

        yPosition -= 25;

        // Line items with pagination
        for (const item of lineItems) {
            // Check if we need a new page for this item
            if (checkPageSpace(25)) {
                drawHeader(); // Draw header on new page
                
                // Redraw table header on new page
                page.drawRectangle({
                    x: 50,
                    y: yPosition - 5,
                    width: width - 100,
                    height: 25,
                    color: rgb(0.9, 0.9, 0.9),
                    borderColor: rgb(0.7, 0.7, 0.7),
                    borderWidth: 1,
                });

                headers.forEach(header => {
                    page.drawText(header.text, {
                        x: header.x,
                        y: yPosition + 5,
                        size: 9,
                        font: boldFont,
                        color: rgb(0, 0, 0),
                    });
                });

                yPosition -= 25;
            }

            const baseAmount = parseFloat(item.base_amount || 0);
            const cessAmount = parseFloat(item.cess_amount || 0);
            const addonAmount = parseFloat(item.addon_amount || 0);
            const cgstAmount = parseFloat(item.cgst_amount || 0);
            const sgstAmount = parseFloat(item.sgst_amount || 0);
            const lineTotal = parseFloat(item.line_total || 0);

            const rowData = [
                { text: sanitizeTextForPDF(item.mobile_number || 'N/A'), x: 55 },
                { text: sanitizeTextForPDF((item.plan_name || 'N/A').substring(0, 12)), x: 150 },
                { text: sanitizeTextForPDF(item.billing_days?.toString() || '0'), x: 225 },
                { text: formatCurrency(baseAmount), x: 255 },
                { text: formatCurrency(cessAmount), x: 310 },
                { text: formatCurrency(addonAmount), x: 355 },
                { text: formatCurrency(cgstAmount), x: 405 },
                { text: formatCurrency(sgstAmount), x: 450 },
                { text: formatCurrency(lineTotal), x: 495 }
            ];

            rowData.forEach(cell => {
                page.drawText(cell.text, {
                    x: cell.x,
                    y: yPosition,
                    size: 8,
                    font: font,
                    color: rgb(0, 0, 0),
                });
            });

            yPosition -= 20;
        }

        // === TOTALS SECTION ===
        checkPageSpace(100); // Check space for totals section
        yPosition -= 20;
        
        const subtotal = parseFloat(invoice.subtotal || 0);
        const totalCGST = parseFloat(invoice.total_cgst || 0);
        const totalSGST = parseFloat(invoice.total_sgst || 0);
        const grandTotal = parseFloat(invoice.grand_total || 0);

        const totalsData = [
            { label: 'Subtotal:', amount: subtotal },
            { label: 'CGST (9%):', amount: totalCGST },
            { label: 'SGST (9%):', amount: totalSGST }
        ];

        totalsData.forEach(total => {
            page.drawText(total.label, { x: 420, y: yPosition, size: 10, font: font });
            page.drawText(formatCurrency(total.amount), { x: 500, y: yPosition, size: 10, font: font });
            yPosition -= 15;
        });

        // Grand total
        page.drawRectangle({
            x: 400,
            y: yPosition - 5,
            width: 145,
            height: 20,
            color: rgb(0.9, 0.95, 1),
            borderColor: rgb(0.2, 0.3, 0.7),
            borderWidth: 1,
        });

        page.drawText('GRAND TOTAL:', { x: 410, y: yPosition + 5, size: 12, font: boldFont, color: rgb(0.1, 0.2, 0.6) });
        page.drawText(formatCurrency(grandTotal), { x: 500, y: yPosition + 5, size: 12, font: boldFont, color: rgb(0.8, 0.1, 0.1) });

        // === ENHANCED BANKING DETAILS ===
        checkPageSpace(120); // Check space for banking section
        yPosition -= 40;
        if (settings.bank_name || settings.bank_account_number) {
            // Banking section header
            page.drawRectangle({
                x: 50,
                y: yPosition - 5,
                width: 495,
                height: 20,
                color: rgb(0.9, 0.95, 1),
                borderColor: rgb(0.2, 0.3, 0.7),
                borderWidth: 1,
            });
            
            page.drawText('PAYMENT DETAILS', { 
                x: 60, 
                y: yPosition + 5, 
                size: 12, 
                font: boldFont,
                color: rgb(0.1, 0.2, 0.6)
            });
            yPosition -= 25;

            // Banking details in organized format
            const bankingDetails = [
                { label: 'Bank Name:', value: settings.bank_name },
                { label: 'Account Number:', value: settings.bank_account_number },
                { label: 'IFSC Code:', value: settings.bank_ifsc },
                { label: 'Branch:', value: settings.bank_branch },
                { label: 'Account Type:', value: settings.bank_account_type || 'Current Account' }
            ];

            let leftColumn = 60;
            let rightColumn = 300;
            let currentY = yPosition;

            bankingDetails.forEach((detail, index) => {
                if (detail.value) {
                    const xPos = index % 2 === 0 ? leftColumn : rightColumn;
                    if (index % 2 === 0 && index > 0) currentY -= 15;
                    
                    // Label
                    page.drawText(detail.label, { 
                        x: xPos, 
                        y: currentY, 
                        size: 9, 
                        font: boldFont,
                        color: rgb(0.2, 0.2, 0.2)
                    });
                    
                    // Value
                    page.drawText(sanitizeTextForPDF(detail.value), { 
                        x: xPos + 80, 
                        y: currentY, 
                        size: 9, 
                        font: font,
                        color: rgb(0.1, 0.1, 0.1)
                    });
                }
            });

            yPosition = currentY - 20;

            // Payment instruction if available
            if (settings.payment_instruction) {
                checkPageSpace(30);
                page.drawText('Payment Instructions:', { 
                    x: 60, 
                    y: yPosition, 
                    size: 9, 
                    font: boldFont,
                    color: rgb(0.2, 0.2, 0.2)
                });
                yPosition -= 12;
                
                const instructionLines = sanitizeTextForPDF(settings.payment_instruction).match(/.{1,80}/g) || [sanitizeTextForPDF(settings.payment_instruction)];
                instructionLines.slice(0, 2).forEach(line => {
                    page.drawText(line, { 
                        x: 60, 
                        y: yPosition, 
                        size: 8, 
                        font: font,
                        color: rgb(0.3, 0.3, 0.3)
                    });
                    yPosition -= 10;
                });
            }
        }

        // === ENHANCED AUTHORIZED PERSON WITH SIGNATURE & STAMP ===
        checkPageSpace(120); // More space needed for images
        yPosition -= 20;
        page.drawText(sanitizeTextForPDF(`For ${settings.company_name || 'AKCHAYAA AGENCIES'}`), { 
            x: 400, 
            y: yPosition, 
            size: 10, 
            font: font,
            color: rgb(0.3, 0.3, 0.3)
        });
        
        yPosition -= 15;
        
        // Add company stamp if available (left side)
        if (stampImage) {
            page.drawImage(stampImage, {
                x: 80,
                y: yPosition - 60,
                width: 80,
                height: 60,
            });
        }
        
        // Authorized person details (right side)
        if (signatureImage) {
            // Add signature image
            page.drawImage(signatureImage, {
                x: 420,
                y: yPosition - 40,
                width: 100,
                height: 30,
            });
            yPosition -= 45;
        } else {
            yPosition -= 40;
        }
        
        if (settings.authorized_person_name) {
            page.drawText(sanitizeTextForPDF(settings.authorized_person_name), { 
                x: 400, 
                y: yPosition, 
                size: 12, 
                font: boldFont,
                color: rgb(0, 0, 0)
            });
            yPosition -= 12;
            
            if (settings.authorized_person_designation) {
                page.drawText(sanitizeTextForPDF(settings.authorized_person_designation), { 
                    x: 400, 
                    y: yPosition, 
                    size: 9, 
                    font: font,
                    color: rgb(0.4, 0.4, 0.4)
                });
            }
        } else {
            page.drawText('Authorized Signatory', { 
                x: 400, 
                y: yPosition, 
                size: 10, 
                font: font,
                color: rgb(0.5, 0.5, 0.5)
            });
        }

        // Footer
        yPosition -= 30;
        page.drawText('Thank you for your business!', {
            x: 50,
            y: yPosition,
            size: 11,
            font: boldFont,
            color: rgb(0.1, 0.5, 0.1),
        });

        // Generate PDF bytes
        const pdfBytes = await pdfDoc.save();
        return pdfBytes;

    } catch (error) {
        console.error('PDF Generation Error:', error);
        throw new Error(`PDF generation failed: ${error.message}`);
    }
}

module.exports = {
    generateInvoicePDF,
    sanitizeTextForPDF,
    formatCurrency
};
