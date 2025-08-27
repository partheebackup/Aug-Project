-- Mobile Recharge Management System Database Schema
-- Generated on: 2025-08-04T07:50:03.127Z
-- Database: mobile_recharge_app

SET SQL_MODE = "NO_AUTO_VALUE_ON_ZERO";
START TRANSACTION;
SET time_zone = "+00:00";

-- --------------------------------------------------------

-- Table structure for table `addon_recharges`

DROP TABLE IF EXISTS `addon_recharges`;
CREATE TABLE `addon_recharges` (
  `id` int NOT NULL AUTO_INCREMENT,
  `mobile_number_id` int NOT NULL,
  `addon_plan_id` int NOT NULL,
  `recharge_date` date NOT NULL,
  `amount` decimal(10,2) NOT NULL,
  `cgst_amount` decimal(10,2) DEFAULT NULL,
  `sgst_amount` decimal(10,2) DEFAULT NULL,
  `total_amount` decimal(10,2) DEFAULT NULL,
  `notes` text,
  `created_by` int DEFAULT NULL,
  `created_at` timestamp NULL DEFAULT CURRENT_TIMESTAMP,
  `updated_at` timestamp NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  KEY `mobile_number_id` (`mobile_number_id`),
  KEY `addon_plan_id` (`addon_plan_id`),
  KEY `created_by` (`created_by`),
  CONSTRAINT `addon_recharges_ibfk_1` FOREIGN KEY (`mobile_number_id`) REFERENCES `mobile_numbers` (`id`) ON DELETE CASCADE,
  CONSTRAINT `addon_recharges_ibfk_2` FOREIGN KEY (`addon_plan_id`) REFERENCES `plans` (`id`),
  CONSTRAINT `addon_recharges_ibfk_3` FOREIGN KEY (`created_by`) REFERENCES `users` (`id`)
) ENGINE=InnoDB AUTO_INCREMENT=6 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

-- Table structure for table `clients`

DROP TABLE IF EXISTS `clients`;
CREATE TABLE `clients` (
  `id` int NOT NULL AUTO_INCREMENT,
  `client_name` varchar(100) NOT NULL,
  `contact_person` varchar(100) DEFAULT NULL,
  `email` varchar(100) DEFAULT NULL,
  `phone` varchar(15) DEFAULT NULL,
  `address` text,
  `city` varchar(50) DEFAULT NULL,
  `state` varchar(50) DEFAULT NULL,
  `pincode` varchar(10) DEFAULT NULL,
  `gstin` varchar(20) DEFAULT NULL,
  `billing_cycle` enum('monthly','quarterly') DEFAULT 'monthly',
  `next_billing_month` date DEFAULT NULL,
  `status` enum('active','inactive') DEFAULT 'active',
  `created_at` timestamp NULL DEFAULT CURRENT_TIMESTAMP,
  `updated_at` timestamp NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`)
) ENGINE=InnoDB AUTO_INCREMENT=8 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

-- Table structure for table `invoice_line_items`

DROP TABLE IF EXISTS `invoice_line_items`;
CREATE TABLE `invoice_line_items` (
  `id` int NOT NULL AUTO_INCREMENT,
  `invoice_id` int NOT NULL,
  `mobile_number_id` int NOT NULL,
  `item_type` enum('base_plan','addon','plan_change') DEFAULT 'base_plan',
  `plan_id` int DEFAULT NULL,
  `description` text,
  `billing_days` int DEFAULT NULL,
  `base_amount` decimal(10,2) DEFAULT NULL,
  `cess_amount` decimal(10,2) DEFAULT NULL,
  `addon_amount` decimal(10,2) DEFAULT NULL,
  `cgst_amount` decimal(10,2) DEFAULT NULL,
  `sgst_amount` decimal(10,2) DEFAULT NULL,
  `line_total` decimal(10,2) DEFAULT NULL,
  `created_at` timestamp NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  KEY `mobile_number_id` (`mobile_number_id`),
  KEY `plan_id` (`plan_id`),
  KEY `idx_invoice_line_items_invoice` (`invoice_id`),
  CONSTRAINT `invoice_line_items_ibfk_1` FOREIGN KEY (`invoice_id`) REFERENCES `invoices` (`id`) ON DELETE CASCADE,
  CONSTRAINT `invoice_line_items_ibfk_2` FOREIGN KEY (`mobile_number_id`) REFERENCES `mobile_numbers` (`id`),
  CONSTRAINT `invoice_line_items_ibfk_3` FOREIGN KEY (`plan_id`) REFERENCES `plans` (`id`)
) ENGINE=InnoDB AUTO_INCREMENT=856 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

-- Table structure for table `invoices`

DROP TABLE IF EXISTS `invoices`;
CREATE TABLE `invoices` (
  `id` int NOT NULL AUTO_INCREMENT,
  `invoice_number` varchar(50) NOT NULL,
  `client_id` int NOT NULL,
  `billing_period_start` date NOT NULL,
  `billing_period_end` date NOT NULL,
  `total_base_charges` decimal(10,2) DEFAULT NULL,
  `total_cess` decimal(10,2) DEFAULT NULL,
  `total_addon_charges` decimal(10,2) DEFAULT NULL,
  `total_cgst` decimal(10,2) DEFAULT NULL,
  `total_sgst` decimal(10,2) DEFAULT NULL,
  `grand_total` decimal(10,2) DEFAULT NULL,
  `status` enum('draft','sent','paid') DEFAULT 'draft',
  `generated_by` int DEFAULT NULL,
  `generated_at` timestamp NULL DEFAULT CURRENT_TIMESTAMP,
  `sent_at` timestamp NULL DEFAULT NULL,
  `paid_at` timestamp NULL DEFAULT NULL,
  `created_at` timestamp NULL DEFAULT CURRENT_TIMESTAMP,
  `updated_at` timestamp NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  UNIQUE KEY `invoice_number` (`invoice_number`),
  KEY `generated_by` (`generated_by`),
  KEY `idx_invoices_client` (`client_id`),
  CONSTRAINT `invoices_ibfk_1` FOREIGN KEY (`client_id`) REFERENCES `clients` (`id`),
  CONSTRAINT `invoices_ibfk_2` FOREIGN KEY (`generated_by`) REFERENCES `users` (`id`)
) ENGINE=InnoDB AUTO_INCREMENT=58 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

-- Table structure for table `mobile_numbers`

DROP TABLE IF EXISTS `mobile_numbers`;
CREATE TABLE `mobile_numbers` (
  `id` int NOT NULL AUTO_INCREMENT,
  `mobile_number` varchar(15) NOT NULL,
  `client_id` int NOT NULL,
  `operator` varchar(50) DEFAULT NULL,
  `current_plan_id` int DEFAULT NULL,
  `plan_expiry_date` date DEFAULT NULL,
  `status` enum('active','overdue','inactive') DEFAULT 'active',
  `assigned_date` timestamp NULL DEFAULT NULL,
  `created_at` timestamp NULL DEFAULT CURRENT_TIMESTAMP,
  `updated_at` timestamp NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  UNIQUE KEY `mobile_number` (`mobile_number`),
  KEY `current_plan_id` (`current_plan_id`),
  KEY `idx_mobile_numbers_client` (`client_id`),
  KEY `idx_mobile_numbers_expiry` (`plan_expiry_date`),
  CONSTRAINT `mobile_numbers_ibfk_1` FOREIGN KEY (`client_id`) REFERENCES `clients` (`id`) ON DELETE CASCADE,
  CONSTRAINT `mobile_numbers_ibfk_2` FOREIGN KEY (`current_plan_id`) REFERENCES `plans` (`id`) ON DELETE SET NULL
) ENGINE=InnoDB AUTO_INCREMENT=56 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

-- Table structure for table `plans`

DROP TABLE IF EXISTS `plans`;
CREATE TABLE `plans` (
  `id` int NOT NULL AUTO_INCREMENT,
  `plan_name` varchar(100) NOT NULL,
  `operator` varchar(50) DEFAULT NULL,
  `category` enum('Base Plan','Add-on') DEFAULT 'Base Plan',
  `price` decimal(10,2) NOT NULL,
  `validity_days` int DEFAULT NULL,
  `data_limit` varchar(50) DEFAULT NULL,
  `talk_time` decimal(10,2) DEFAULT '0.00',
  `sms_count` int DEFAULT '0',
  `description` text,
  `status` enum('active','inactive') DEFAULT 'active',
  `created_at` timestamp NULL DEFAULT CURRENT_TIMESTAMP,
  `updated_at` timestamp NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`)
) ENGINE=InnoDB AUTO_INCREMENT=12 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

-- Data for table `plans`

INSERT INTO `plans` (`id`, `plan_name`, `operator`, `category`, `price`, `validity_days`, `data_limit`, `talk_time`, `sms_count`, `description`, `status`, `created_at`, `updated_at`) VALUES (1, '1.5 gb/d', 'Jio', 'Base Plan', '799.00', 84, '1.5GB', '0.00', 100, 'Base Plan Unlimited Calls + 1.5 gb/d', 'active', '2025-01-01 04:30:00', '2025-01-01 04:30:00');
INSERT INTO `plans` (`id`, `plan_name`, `operator`, `category`, `price`, `validity_days`, `data_limit`, `talk_time`, `sms_count`, `description`, `status`, `created_at`, `updated_at`) VALUES (2, '2 gb/d', 'Jio', 'Base Plan', '859.00', 84, '2GB/day', '0.00', 100, 'Base Plan Unlimited Calls + 2 gb/d', 'active', '2025-01-01 04:30:00', '2025-01-01 04:30:00');
INSERT INTO `plans` (`id`, `plan_name`, `operator`, `category`, `price`, `validity_days`, `data_limit`, `talk_time`, `sms_count`, `description`, `status`, `created_at`, `updated_at`) VALUES (3, 'JP 123', 'Jio', 'Base Plan', '123.00', 28, '-', '0.00', 50, 'Base Plan Calls Only for Jio Phones', 'active', '2025-01-01 04:30:00', '2025-01-01 04:30:00');
INSERT INTO `plans` (`id`, `plan_name`, `operator`, `category`, `price`, `validity_days`, `data_limit`, `talk_time`, `sms_count`, `description`, `status`, `created_at`, `updated_at`) VALUES (4, '3 gb/d', 'Jio', 'Base Plan', '1199.00', 84, '3GB/day', '0.00', 100, 'Base Plan Unlimited Calls + 3 gb/d', 'active', '2025-01-01 04:30:00', '2025-01-01 04:30:00');
INSERT INTO `plans` (`id`, `plan_name`, `operator`, `category`, `price`, `validity_days`, `data_limit`, `talk_time`, `sms_count`, `description`, `status`, `created_at`, `updated_at`) VALUES (5, 'ISD Pack', 'Jio', 'Add-on', '501.00', 28, NULL, '427.00', 0, 'ISD ISD pack with Rs. 427 Wallet', 'active', '2025-01-01 04:30:00', '2025-01-01 04:30:00');
INSERT INTO `plans` (`id`, `plan_name`, `operator`, `category`, `price`, `validity_days`, `data_limit`, `talk_time`, `sms_count`, `description`, `status`, `created_at`, `updated_at`) VALUES (6, 'Global IR Pack 1', 'Jio', 'Add-on', '1101.00', 28, NULL, '933.90', 0, 'IR Pack wallet pack all countries', 'active', '2025-01-01 04:30:00', '2025-01-01 04:30:00');
INSERT INTO `plans` (`id`, `plan_name`, `operator`, `category`, `price`, `validity_days`, `data_limit`, `talk_time`, `sms_count`, `description`, `status`, `created_at`, `updated_at`) VALUES (7, 'Global IR Pack 2', 'Jio', 'Add-on', '1102.00', 28, NULL, '934.80', NULL, 'IR Pack wallet pack all countries', 'active', '2025-01-01 04:30:00', '2025-07-27 15:44:25');
INSERT INTO `plans` (`id`, `plan_name`, `operator`, `category`, `price`, `validity_days`, `data_limit`, `talk_time`, `sms_count`, `description`, `status`, `created_at`, `updated_at`) VALUES (8, 'Sp. IR Pack 1', 'Jio', 'Add-on', '2499.00', 10, NULL, '0.00', 0, 'IR Pack 100 min', 'active', NULL, '2025-07-27 14:32:44');
INSERT INTO `plans` (`id`, `plan_name`, `operator`, `category`, `price`, `validity_days`, `data_limit`, `talk_time`, `sms_count`, `description`, `status`, `created_at`, `updated_at`) VALUES (9, 'Data Add 15 gb', 'Jio', 'Add-on', '195.00', 90, NULL, '0.00', 0, 'Data Budget-friendly plan', 'active', '2025-01-01 04:30:00', '2025-01-01 04:30:00');
INSERT INTO `plans` (`id`, `plan_name`, `operator`, `category`, `price`, `validity_days`, `data_limit`, `talk_time`, `sms_count`, `description`, `status`, `created_at`, `updated_at`) VALUES (10, 'Data Add 30 gb', 'Jio', 'Add-on', '219.00', 30, NULL, '0.00', 0, 'IR Pack More Data', 'active', '2025-01-01 04:30:00', '2025-01-01 04:30:00');
INSERT INTO `plans` (`id`, `plan_name`, `operator`, `category`, `price`, `validity_days`, `data_limit`, `talk_time`, `sms_count`, `description`, `status`, `created_at`, `updated_at`) VALUES (11, 'Data Add 50 gb', 'Jio', 'Add-on', '359.00', 28, NULL, '0.00', 0, 'IR Pack More Data', 'active', '2025-01-01 04:30:00', '2025-01-01 04:30:00');

-- Table structure for table `recharge_entries`

DROP TABLE IF EXISTS `recharge_entries`;
CREATE TABLE `recharge_entries` (
  `id` int NOT NULL AUTO_INCREMENT,
  `mobile_number_id` int NOT NULL,
  `plan_id` int NOT NULL,
  `recharge_date` date NOT NULL,
  `expiry_date` date NOT NULL,
  `amount` decimal(10,2) NOT NULL,
  `base_charges` decimal(10,2) DEFAULT NULL,
  `cess_amount` decimal(10,2) DEFAULT NULL,
  `cgst_amount` decimal(10,2) DEFAULT NULL,
  `sgst_amount` decimal(10,2) DEFAULT NULL,
  `total_amount` decimal(10,2) DEFAULT NULL,
  `billing_days` int DEFAULT NULL,
  `notes` text,
  `created_by` int DEFAULT NULL,
  `created_at` timestamp NULL DEFAULT CURRENT_TIMESTAMP,
  `updated_at` timestamp NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  KEY `plan_id` (`plan_id`),
  KEY `created_by` (`created_by`),
  KEY `idx_recharge_entries_mobile` (`mobile_number_id`),
  KEY `idx_recharge_entries_date` (`recharge_date`),
  CONSTRAINT `recharge_entries_ibfk_1` FOREIGN KEY (`mobile_number_id`) REFERENCES `mobile_numbers` (`id`) ON DELETE CASCADE,
  CONSTRAINT `recharge_entries_ibfk_2` FOREIGN KEY (`plan_id`) REFERENCES `plans` (`id`),
  CONSTRAINT `recharge_entries_ibfk_3` FOREIGN KEY (`created_by`) REFERENCES `users` (`id`)
) ENGINE=InnoDB AUTO_INCREMENT=2 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

-- Table structure for table `settings`

DROP TABLE IF EXISTS `settings`;
CREATE TABLE `settings` (
  `id` int NOT NULL AUTO_INCREMENT,
  `setting_key` varchar(100) NOT NULL,
  `setting_value` text,
  `setting_type` enum('text','number','boolean','file') DEFAULT 'text',
  `description` text,
  `created_at` timestamp NULL DEFAULT CURRENT_TIMESTAMP,
  `updated_at` timestamp NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  UNIQUE KEY `setting_key` (`setting_key`)
) ENGINE=InnoDB AUTO_INCREMENT=126 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

-- Data for table `settings`

INSERT INTO `settings` (`id`, `setting_key`, `setting_value`, `setting_type`, `description`, `created_at`, `updated_at`) VALUES (1, 'company_name', 'Akchayaa Agencies', 'text', 'Company/Organization name', '2025-07-27 12:29:07', '2025-08-03 14:50:14');
INSERT INTO `settings` (`id`, `setting_key`, `setting_value`, `setting_type`, `description`, `created_at`, `updated_at`) VALUES (2, 'company_address', '1/6, Sriram Nagar, Anaimalai - 642104', 'text', 'Company address', '2025-07-27 12:29:07', '2025-08-03 14:50:14');
INSERT INTO `settings` (`id`, `setting_key`, `setting_value`, `setting_type`, `description`, `created_at`, `updated_at`) VALUES (3, 'company_contact', '96325 33303', 'text', 'Primary contact number', '2025-07-27 12:29:07', '2025-08-03 14:50:14');
INSERT INTO `settings` (`id`, `setting_key`, `setting_value`, `setting_type`, `description`, `created_at`, `updated_at`) VALUES (4, 'company_email', 'akchayaaa@gmail.com', 'text', 'Company email', '2025-07-27 12:29:07', '2025-08-03 14:50:14');
INSERT INTO `settings` (`id`, `setting_key`, `setting_value`, `setting_type`, `description`, `created_at`, `updated_at`) VALUES (5, 'company_gst', '33AXMPA5273E1ZQ', 'text', 'GST registration number', '2025-07-27 12:29:07', '2025-08-03 14:50:14');
INSERT INTO `settings` (`id`, `setting_key`, `setting_value`, `setting_type`, `description`, `created_at`, `updated_at`) VALUES (6, 'cgst_rate', '9', 'number', 'Default CGST rate', '2025-07-27 12:29:07', '2025-08-03 14:50:14');
INSERT INTO `settings` (`id`, `setting_key`, `setting_value`, `setting_type`, `description`, `created_at`, `updated_at`) VALUES (7, 'sgst_rate', '9', 'number', 'Default SGST rate', '2025-07-27 12:29:07', '2025-08-03 14:50:14');
INSERT INTO `settings` (`id`, `setting_key`, `setting_value`, `setting_type`, `description`, `created_at`, `updated_at`) VALUES (8, 'plan_change_charges', '0', 'number', 'Plan change charges', '2025-07-27 12:29:07', '2025-08-03 14:50:14');
INSERT INTO `settings` (`id`, `setting_key`, `setting_value`, `setting_type`, `description`, `created_at`, `updated_at`) VALUES (9, 'logo_path', '', 'file', 'Path to company logo image', '2025-07-27 12:29:07', '2025-07-30 13:08:35');
INSERT INTO `settings` (`id`, `setting_key`, `setting_value`, `setting_type`, `description`, `created_at`, `updated_at`) VALUES (10, 'signature_path', '/uploads/settings/file-1754235388430-157021047.png', 'file', 'Path to authorized person signature image', '2025-07-27 12:29:07', '2025-08-03 15:36:28');
INSERT INTO `settings` (`id`, `setting_key`, `setting_value`, `setting_type`, `description`, `created_at`, `updated_at`) VALUES (11, 'stamp_path', '/uploads/settings/file-1754235394570-333139229.png', 'file', 'Path to company seal/stamp image', '2025-07-27 12:29:07', '2025-08-03 15:36:34');
INSERT INTO `settings` (`id`, `setting_key`, `setting_value`, `setting_type`, `description`, `created_at`, `updated_at`) VALUES (12, 'company_pan', 'AXMPA5273E', 'text', 'Company PAN Number', '2025-07-27 13:56:22', '2025-08-03 14:50:14');
INSERT INTO `settings` (`id`, `setting_key`, `setting_value`, `setting_type`, `description`, `created_at`, `updated_at`) VALUES (13, 'invoice_prefix', 'AG_25-26', 'text', 'Prefix for invoice numbers', '2025-07-27 19:23:57', '2025-08-03 14:50:14');
INSERT INTO `settings` (`id`, `setting_key`, `setting_value`, `setting_type`, `description`, `created_at`, `updated_at`) VALUES (14, 'bank_name', 'Indian Bank', 'text', 'Bank name for payments', '2025-07-27 19:34:38', '2025-08-03 14:50:14');
INSERT INTO `settings` (`id`, `setting_key`, `setting_value`, `setting_type`, `description`, `created_at`, `updated_at`) VALUES (15, 'bank_account_number', '6977178717', 'text', 'Bank account number', '2025-07-27 19:34:38', '2025-08-03 14:50:14');
INSERT INTO `settings` (`id`, `setting_key`, `setting_value`, `setting_type`, `description`, `created_at`, `updated_at`) VALUES (16, 'bank_ifsc', 'IDIB000A215', 'text', 'Bank IFSC code', '2025-07-27 19:34:38', '2025-08-03 14:50:14');
INSERT INTO `settings` (`id`, `setting_key`, `setting_value`, `setting_type`, `description`, `created_at`, `updated_at`) VALUES (17, 'bank_branch', 'Anaimalai Branch', 'text', 'Bank branch name', '2025-07-27 19:34:38', '2025-08-03 14:50:14');
INSERT INTO `settings` (`id`, `setting_key`, `setting_value`, `setting_type`, `description`, `created_at`, `updated_at`) VALUES (18, 'authorized_person_name', 'Authorized Person', 'text', 'Name of authorized signatory', '2025-07-27 19:34:38', '2025-08-03 14:50:14');
INSERT INTO `settings` (`id`, `setting_key`, `setting_value`, `setting_type`, `description`, `created_at`, `updated_at`) VALUES (19, 'authorized_person_designation', 'Manager', 'text', 'Designation of authorized person', '2025-07-27 19:34:38', '2025-08-03 14:50:14');
INSERT INTO `settings` (`id`, `setting_key`, `setting_value`, `setting_type`, `description`, `created_at`, `updated_at`) VALUES (35, 'bank_account_holder', 'Akchayaa Agencies', 'text', 'Account holder name', '2025-07-27 20:43:20', '2025-07-30 13:08:35');
INSERT INTO `settings` (`id`, `setting_key`, `setting_value`, `setting_type`, `description`, `created_at`, `updated_at`) VALUES (42, 'email_host', 'smtp.gmail.com', 'text', 'SMTP host for email', '2025-07-27 20:43:20', '2025-08-04 07:37:40');
INSERT INTO `settings` (`id`, `setting_key`, `setting_value`, `setting_type`, `description`, `created_at`, `updated_at`) VALUES (43, 'email_port', '587', 'number', 'SMTP port', '2025-07-27 20:43:20', '2025-08-04 07:37:40');
INSERT INTO `settings` (`id`, `setting_key`, `setting_value`, `setting_type`, `description`, `created_at`, `updated_at`) VALUES (79, 'email_secure', 'false', 'text', 'Email configuration: email_secure', '2025-08-02 04:27:17', '2025-08-04 07:37:40');
INSERT INTO `settings` (`id`, `setting_key`, `setting_value`, `setting_type`, `description`, `created_at`, `updated_at`) VALUES (80, 'email_user', 'akchayaaa@gmail.com', 'text', 'Email configuration: email_user', '2025-08-02 04:27:17', '2025-08-04 07:37:40');
INSERT INTO `settings` (`id`, `setting_key`, `setting_value`, `setting_type`, `description`, `created_at`, `updated_at`) VALUES (81, 'email_password', 'znoh harv voxa yjcn', 'text', 'Email configuration: email_password', '2025-08-02 04:27:17', '2025-08-04 07:37:40');
INSERT INTO `settings` (`id`, `setting_key`, `setting_value`, `setting_type`, `description`, `created_at`, `updated_at`) VALUES (82, 'email_from_name', 'Akchayaa Agencies', 'text', 'Email configuration: email_from_name', '2025-08-02 04:27:17', '2025-08-04 07:37:40');
INSERT INTO `settings` (`id`, `setting_key`, `setting_value`, `setting_type`, `description`, `created_at`, `updated_at`) VALUES (83, 'email_from_email', 'akchayaaa@gmail.com', 'text', 'Email configuration: email_from_email', '2025-08-02 04:27:17', '2025-08-04 07:37:40');

-- Table structure for table `users`

DROP TABLE IF EXISTS `users`;
CREATE TABLE `users` (
  `id` int NOT NULL AUTO_INCREMENT,
  `username` varchar(50) NOT NULL,
  `email` varchar(100) DEFAULT NULL,
  `password` varchar(255) NOT NULL,
  `role` enum('admin','user') DEFAULT 'user',
  `first_name` varchar(50) DEFAULT NULL,
  `last_name` varchar(50) DEFAULT NULL,
  `is_active` tinyint(1) DEFAULT '1',
  `created_at` timestamp NULL DEFAULT CURRENT_TIMESTAMP,
  `updated_at` timestamp NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  UNIQUE KEY `username` (`username`)
) ENGINE=InnoDB AUTO_INCREMENT=6 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

-- Data for table `users`

INSERT INTO `users` (`id`, `username`, `email`, `password`, `role`, `first_name`, `last_name`, `is_active`, `created_at`, `updated_at`) VALUES (1, 'AGAdmin', 'parthipanvelusamy@gmail.com', '$2a$10$IbIzXU.QQ1jsnkbxjVrSveyFR1hn7toMYFsw39qIKh9QcfAlWKge6', 'admin', 'Parthipan', 'Velusamy', 1, '2025-01-01 04:30:00', '2025-08-03 05:30:06');
INSERT INTO `users` (`id`, `username`, `email`, `password`, `role`, `first_name`, `last_name`, `is_active`, `created_at`, `updated_at`) VALUES (2, 'Jiouser1', '-', '$2a$10$5xs8jYH1j2Fz/hv3eCq4F.vRCcvELMFzopNbI8wmV.NN80nvQ7Pni', 'user', 'John', 'Smith', 1, '2025-01-01 04:30:00', '2025-08-03 05:30:06');
INSERT INTO `users` (`id`, `username`, `email`, `password`, `role`, `first_name`, `last_name`, `is_active`, `created_at`, `updated_at`) VALUES (3, 'Manik', 'akchayaaa@gmail.com', '$2a$10$5xs8jYH1j2Fz/hv3eCq4F.vRCcvELMFzopNbI8wmV.NN80nvQ7Pni', 'admin', 'Manik', 'Baasha', 1, '2025-01-01 04:30:00', '2025-08-03 05:30:06');
INSERT INTO `users` (`id`, `username`, `email`, `password`, `role`, `first_name`, `last_name`, `is_active`, `created_at`, `updated_at`) VALUES (4, 'testuser', 'test@example.com', '$2a$10$HulQ5LZJHmbVRHVVdmI9XuOwFvlMBhnO/T1nKESSYtKT4TiPIKlNm', 'admin', NULL, NULL, 1, '2025-07-27 17:56:31', '2025-07-27 17:56:31');
INSERT INTO `users` (`id`, `username`, `email`, `password`, `role`, `first_name`, `last_name`, `is_active`, `created_at`, `updated_at`) VALUES (5, 'testinvoice', 'test@test.com', '$2a$12$wCS3FXs0iEt4vbQW/zq4yO66jmpDyCuwgAfw9.H9zvLLMbQ2dihYS', 'admin', NULL, NULL, 1, '2025-07-27 18:29:52', '2025-07-27 18:29:52');

COMMIT;

-- --------------------------------------------------------
-- Production Database Setup Complete
-- --------------------------------------------------------
