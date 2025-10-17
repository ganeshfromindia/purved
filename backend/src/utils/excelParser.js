const XLSX = require('xlsx');
const fs = require('fs');

class ExcelParser {
  static parseFile(filePath) {
    try {
      // Read the file
      const workbook = XLSX.readFile(filePath);
      const sheetName = workbook.SheetNames[0];
      const worksheet = workbook.Sheets[sheetName];
      
      // Convert to JSON
      const jsonData = XLSX.utils.sheet_to_json(worksheet, { header: 1 });
      
      if (jsonData.length < 2) {
        throw new Error('Excel file must have at least a header row and one data row');
      }
      
      // Get headers (first row)
      const headers = jsonData[0].map(header => header ? header.toString().trim().toLowerCase() : '');
      
      // Expected headers mapping
      const expectedHeaders = {
        'title': ['title', 'salutation', 'prefix'],
        'name': ['name', 'full name', 'fullname', 'first name', 'firstname'],
        'email': ['email', 'email address', 'e-mail'],
        'phone': ['phone', 'phone number', 'phone_number', 'mobile', 'telephone'],
        'address': ['address', 'street address', 'street_address'],
        'city': ['city', 'town'],
        'country': ['country', 'nation']
      };
      
      // Map headers to standard field names
      const headerMapping = {};
      Object.keys(expectedHeaders).forEach(field => {
        const foundHeader = headers.find(header => 
          expectedHeaders[field].some(expected => 
            header.includes(expected) || expected.includes(header)
          )
        );
        if (foundHeader) {
          headerMapping[foundHeader] = field;
        }
      });
      
      // Validate required fields
      const requiredFields = ['title', 'name', 'email', 'phone', 'address', 'city', 'country'];
      const missingFields = requiredFields.filter(field => 
        !Object.values(headerMapping).includes(field)
      );
      
      if (missingFields.length > 0) {
        throw new Error(`Missing required columns: ${missingFields.join(', ')}`);
      }
      
      // Process data rows
      const registrations = [];
      const errors = [];
      
      for (let i = 1; i < jsonData.length; i++) {
        const row = jsonData[i];
        if (row.every(cell => !cell || cell.toString().trim() === '')) {
          continue; // Skip empty rows
        }
        
        try {
          const registration = this.parseRow(row, headers, headerMapping, i + 1);
          registrations.push(registration);
        } catch (error) {
          errors.push(`Row ${i + 1}: ${error.message}`);
        }
      }
      
      return {
        registrations,
        errors,
        totalRows: jsonData.length - 1,
        validRows: registrations.length,
        invalidRows: errors.length
      };
      
    } catch (error) {
      throw new Error(`Failed to parse Excel file: ${error.message}`);
    }
  }
  
  static parseRow(row, headers, headerMapping, rowNumber) {
    const data = {};
    
    // Map row data to object
    headers.forEach((header, index) => {
      if (headerMapping[header]) {
        data[headerMapping[header]] = row[index] ? row[index].toString().trim() : '';
      }
    });
    
    // Validate and transform data
    const registration = {
      title: this.validateTitle(data.title, rowNumber),
      name: this.validateName(data.name, rowNumber),
      email: this.validateEmail(data.email, rowNumber),
      phoneNumber: this.validatePhone(data.phone, rowNumber),
      address: this.validateAddress(data.address, rowNumber),
      city: this.validateCity(data.city, rowNumber),
      country: this.validateCountry(data.country, rowNumber),
      source: 'excel'
    };
    
    return registration;
  }
  
  static validateTitle(title, rowNumber) {
    if (!title) {
      throw new Error('Title is required');
    }
    const normalizedTitle = title.toLowerCase().trim();
    if (normalizedTitle === 'mr' || normalizedTitle === 'mister') {
      return 'Mr';
    } else if (normalizedTitle === 'miss' || normalizedTitle === 'ms') {
      return 'Miss';
    } else {
      throw new Error(`Invalid title: ${title}. Must be 'Mr' or 'Miss'`);
    }
  }
  
  static validateName(name, rowNumber) {
    if (!name || name.length < 2) {
      throw new Error('Name is required and must be at least 2 characters');
    }
    return name;
  }
  
  static validateEmail(email, rowNumber) {
    if (!email) {
      throw new Error('Email is required');
    }
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!emailRegex.test(email)) {
      throw new Error(`Invalid email format: ${email}`);
    }
    return email;
  }
  
  static validatePhone(phone, rowNumber) {
    if (!phone) {
      throw new Error('Phone number is required');
    }
    const phoneRegex = /^\+?[0-9\-\s]{7,15}$/;
    if (!phoneRegex.test(phone)) {
      throw new Error(`Invalid phone number format: ${phone}`);
    }
    return phone;
  }
  
  static validateAddress(address, rowNumber) {
    if (!address || address.length < 5) {
      throw new Error('Address is required and must be at least 5 characters');
    }
    return address;
  }
  
  static validateCity(city, rowNumber) {
    if (!city) {
      throw new Error('City is required');
    }
    return city;
  }
  
  static validateCountry(country, rowNumber) {
    if (!country) {
      throw new Error('Country is required');
    }
    return country;
  }
}

module.exports = ExcelParser;
