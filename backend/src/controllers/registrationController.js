const Registration = require('../models/Registration');
const ExcelParser = require('../utils/excelParser');
const fs = require('fs');
const path = require('path');

class RegistrationController {
  // Create a single registration
  static async createRegistration(req, res) {
    try {
      const { title, name, email, phoneNumber, address, city, country } = req.body;
      
      const registration = await Registration.create({
        title,
        name,
        email,
        phoneNumber,
        address,
        city,
        country,
        source: 'form'
      });
      
      res.status(201).json({
        success: true,
        data: registration,
        message: 'Registration created successfully'
      });
    } catch (error) {
      if (error.name === 'SequelizeUniqueConstraintError') {
        res.status(400).json({
          success: false,
          message: 'Email already exists'
        });
      } else if (error.name === 'SequelizeValidationError') {
        res.status(400).json({
          success: false,
          message: 'Validation error',
          errors: error.errors.map(err => err.message)
        });
      } else {
        res.status(500).json({
          success: false,
          message: 'Internal server error',
          error: error.message
        });
      }
    }
  }
  
  // Get all registrations
  static async getAllRegistrations(req, res) {
    try {
      const { page = 1, limit = 10, source } = req.query;
      const offset = (page - 1) * limit;
      
      const whereClause = source ? { source } : {};
      
      const { count, rows } = await Registration.findAndCountAll({
        where: whereClause,
        limit: parseInt(limit),
        offset: parseInt(offset),
        order: [['createdAt', 'DESC']]
      });
      
      res.json({
        success: true,
        data: {
          registrations: rows,
          pagination: {
            currentPage: parseInt(page),
            totalPages: Math.ceil(count / limit),
            totalItems: count,
            itemsPerPage: parseInt(limit)
          }
        }
      });
    } catch (error) {
      res.status(500).json({
        success: false,
        message: 'Internal server error',
        error: error.message
      });
    }
  }
  
  // Get registration by ID
  static async getRegistrationById(req, res) {
    try {
      const { id } = req.params;
      const registration = await Registration.findByPk(id);
      
      if (!registration) {
        return res.status(404).json({
          success: false,
          message: 'Registration not found'
        });
      }
      
      res.json({
        success: true,
        data: registration
      });
    } catch (error) {
      res.status(500).json({
        success: false,
        message: 'Internal server error',
        error: error.message
      });
    }
  }
  
  // Import Excel file
  static async importExcel(req, res) {
    try {
      if (!req.file) {
        return res.status(400).json({
          success: false,
          message: 'No file uploaded'
        });
      }
      
      const filePath = req.file.path;
      
      // Parse Excel file
      const parseResult = ExcelParser.parseFile(filePath);
      
      if (parseResult.errors.length > 0 && parseResult.registrations.length === 0) {
        // Clean up uploaded file
        fs.unlinkSync(filePath);
        
        return res.status(400).json({
          success: false,
          message: 'No valid registrations found in Excel file',
          errors: parseResult.errors
        });
      }
      
      // Save valid registrations to database
      const savedRegistrations = [];
      const saveErrors = [];
      
      for (const registration of parseResult.registrations) {
        try {
          const savedRegistration = await Registration.create(registration);
          savedRegistrations.push(savedRegistration);
        } catch (error) {
          if (error.name === 'SequelizeUniqueConstraintError') {
            saveErrors.push(`Email ${registration.email} already exists`);
          } else {
            saveErrors.push(`Failed to save registration: ${error.message}`);
          }
        }
      }
      
      // Clean up uploaded file
      fs.unlinkSync(filePath);
      
      res.json({
        success: true,
        message: 'Excel file processed successfully',
        data: {
          totalRows: parseResult.totalRows,
          validRows: parseResult.validRows,
          invalidRows: parseResult.invalidRows,
          savedRegistrations: savedRegistrations.length,
          parseErrors: parseResult.errors,
          saveErrors: saveErrors,
          registrations: savedRegistrations
        }
      });
      
    } catch (error) {
      // Clean up uploaded file if it exists
      if (req.file && fs.existsSync(req.file.path)) {
        fs.unlinkSync(req.file.path);
      }
      
      res.status(500).json({
        success: false,
        message: 'Failed to process Excel file',
        error: error.message
      });
    }
  }
  
  // Download Excel template
  static async downloadTemplate(req, res) {
    try {
      const templateData = [
        ['Title', 'Name', 'Email', 'Phone', 'Address', 'City', 'Country'],
        ['Mr', 'John Doe', 'john.doe@example.com', '+1234567890', '123 Main St', 'New York', 'USA'],
        ['Miss', 'Jane Smith', 'jane.smith@example.com', '+0987654321', '456 Oak Ave', 'Los Angeles', 'USA']
      ];
      
      const XLSX = require('xlsx');
      const worksheet = XLSX.utils.aoa_to_sheet(templateData);
      const workbook = XLSX.utils.book_new();
      XLSX.utils.book_append_sheet(workbook, worksheet, 'Registrations');
      
      const buffer = XLSX.write(workbook, { type: 'buffer', bookType: 'xlsx' });
      
      res.setHeader('Content-Type', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
      res.setHeader('Content-Disposition', 'attachment; filename=registration_template.xlsx');
      res.send(buffer);
      
    } catch (error) {
      res.status(500).json({
        success: false,
        message: 'Failed to generate template',
        error: error.message
      });
    }
  }
  
  // Update registration
  static async updateRegistration(req, res) {
    try {
      const { id } = req.params;
      const { title, name, email, phoneNumber, address, city, country } = req.body;
      
      const registration = await Registration.findByPk(id);
      if (!registration) {
        return res.status(404).json({
          success: false,
          message: 'Registration not found'
        });
      }
      
      await registration.update({
        title,
        name,
        email,
        phoneNumber,
        address,
        city,
        country
      });
      
      res.json({
        success: true,
        data: registration,
        message: 'Registration updated successfully'
      });
    } catch (error) {
      if (error.name === 'SequelizeUniqueConstraintError') {
        res.status(400).json({
          success: false,
          message: 'Email already exists'
        });
      } else if (error.name === 'SequelizeValidationError') {
        res.status(400).json({
          success: false,
          message: 'Validation error',
          errors: error.errors.map(err => err.message)
        });
      } else {
        res.status(500).json({
          success: false,
          message: 'Internal server error',
          error: error.message
        });
      }
    }
  }
  
  // Delete registration
  static async deleteRegistration(req, res) {
    try {
      const { id } = req.params;
      const registration = await Registration.findByPk(id);
      
      if (!registration) {
        return res.status(404).json({
          success: false,
          message: 'Registration not found'
        });
      }
      
      await registration.destroy();
      
      res.json({
        success: true,
        message: 'Registration deleted successfully'
      });
    } catch (error) {
      res.status(500).json({
        success: false,
        message: 'Internal server error',
        error: error.message
      });
    }
  }
}

module.exports = RegistrationController;
