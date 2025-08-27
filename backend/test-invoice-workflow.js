// Test Invoice Status Workflow: Draft → Sent → Paid
const axios = require('axios');

const BASE_URL = 'http://localhost:9005/api';

// Login credentials
const loginData = {
  username: 'AGAdmin',
  password: 'Nithhee@5'
};

let authToken = '';

async function login() {
  try {
    const response = await axios.post(`${BASE_URL}/auth/login`, loginData);
    authToken = response.data.data.token;
    console.log('✅ Login successful');
    return true;
  } catch (error) {
    console.error('❌ Login failed:', error.response?.data?.message || error.message);
    return false;
  }
}

async function testInvoiceWorkflow() {
  console.log('\n🧪 Testing Invoice Status Workflow...\n');

  // Set up headers with auth token
  const headers = {
    'Authorization': `Bearer ${authToken}`,
    'Content-Type': 'application/json'
  };

  try {
    // 1. Get invoices to test with
    console.log('📋 Fetching invoices...');
    const invoicesResponse = await axios.get(`${BASE_URL}/invoices`, { headers });
    const invoices = invoicesResponse.data.data.invoices;
    
    if (invoices.length === 0) {
      console.log('❌ No invoices found to test with');
      return;
    }

    // Find invoices in different states
    const draftInvoice = invoices.find(inv => inv.status === 'draft');
    const sentInvoice = invoices.find(inv => inv.status === 'sent');
    const paidInvoice = invoices.find(inv => inv.status === 'paid');

    console.log(`📊 Invoice Status Summary:`);
    console.log(`   Draft invoices: ${invoices.filter(inv => inv.status === 'draft').length}`);
    console.log(`   Sent invoices: ${invoices.filter(inv => inv.status === 'sent').length}`);
    console.log(`   Paid invoices: ${invoices.filter(inv => inv.status === 'paid').length}`);

    // 2. Test Draft → Sent transition (via email)
    if (draftInvoice) {
      console.log(`\n✉️ Testing Draft → Sent transition with invoice ${draftInvoice.invoice_number}...`);
      try {
        const emailResponse = await axios.post(
          `${BASE_URL}/invoices/${draftInvoice.id}/send-email`,
          { recipientEmail: 'test@example.com' },
          { headers }
        );
        console.log('✅ Email sent successfully, status should be updated to "sent"');
      } catch (error) {
        console.log('⚠️ Email send failed (expected if email not configured):', error.response?.data?.message);
      }
    } else {
      console.log('\n⚠️ No draft invoice found to test Draft → Sent transition');
    }

    // 3. Test Sent → Paid transition
    if (sentInvoice) {
      console.log(`\n💰 Testing Sent → Paid transition with invoice ${sentInvoice.invoice_number}...`);
      try {
        const statusResponse = await axios.put(
          `${BASE_URL}/invoices/${sentInvoice.id}/status`,
          { status: 'paid' },
          { headers }
        );
        console.log('✅ Invoice marked as paid successfully');
      } catch (error) {
        console.log('❌ Failed to mark invoice as paid:', error.response?.data?.message);
      }
    } else {
      console.log('\n⚠️ No sent invoice found to test Sent → Paid transition');
    }

    // 4. Test invalid status transitions
    console.log('\n🚫 Testing invalid status transitions...');
    
    if (paidInvoice) {
      try {
        await axios.put(
          `${BASE_URL}/invoices/${paidInvoice.id}/status`,
          { status: 'draft' },
          { headers }
        );
        console.log('❌ Invalid transition allowed (paid → draft) - This should not happen!');
      } catch (error) {
        console.log('✅ Invalid transition correctly rejected:', error.response?.data?.message);
      }
    }

    // 5. Test deletion restrictions
    console.log('\n🗑️ Testing deletion restrictions...');
    
    if (sentInvoice) {
      try {
        await axios.delete(`${BASE_URL}/invoices/${sentInvoice.id}`, { headers });
        console.log('❌ Sent invoice deletion allowed - This should not happen!');
      } catch (error) {
        console.log('✅ Sent invoice deletion correctly prevented:', error.response?.data?.message);
      }
    }

    // 6. Final status check
    console.log('\n📊 Final status check...');
    const finalResponse = await axios.get(`${BASE_URL}/invoices`, { headers });
    const finalInvoices = finalResponse.data.data.invoices;
    
    console.log(`📈 Updated Invoice Status Summary:`);
    console.log(`   Draft invoices: ${finalInvoices.filter(inv => inv.status === 'draft').length}`);
    console.log(`   Sent invoices: ${finalInvoices.filter(inv => inv.status === 'sent').length}`);
    console.log(`   Paid invoices: ${finalInvoices.filter(inv => inv.status === 'paid').length}`);

    console.log('\n✅ Invoice workflow test completed!');

  } catch (error) {
    console.error('❌ Test failed:', error.response?.data?.message || error.message);
  }
}

async function runTest() {
  console.log('🚀 Starting Invoice Status Workflow Test\n');
  
  if (await login()) {
    await testInvoiceWorkflow();
  }
  
  console.log('\n🏁 Test complete!');
}

runTest();
