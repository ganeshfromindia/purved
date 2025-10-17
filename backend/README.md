# Registration Backend API

A Node.js backend API for registration management with Excel file import functionality using Multer and Sequelize.

## Features

- **Registration Management**: CRUD operations for user registrations
- **Excel Import**: Import registrations from Excel files (.xlsx, .xls, .csv)
- **Data Validation**: Comprehensive validation for all fields
- **Database**: SQLite database with Sequelize ORM
- **File Upload**: Multer middleware for handling file uploads
- **Error Handling**: Robust error handling and validation
- **Template Download**: Download Excel template for data import

## API Endpoints

### Registration Endpoints
- `POST /api/register` - Create a new registration
- `GET /api/register` - Get all registrations (with pagination)
- `GET /api/register/:id` - Get registration by ID
- `PUT /api/register/:id` - Update registration
- `DELETE /api/register/:id` - Delete registration

### Excel Import Endpoints
- `POST /api/register/import` - Import registrations from Excel file
- `GET /api/register/template/download` - Download Excel template

### Health Check
- `GET /health` - Server health check

## Installation

1. Navigate to the backend directory:
```bash
cd backend
```

2. Install dependencies:
```bash
npm install
```

3. Start the server:
```bash
# Development mode
npm run dev

# Production mode
npm start
```

## Environment Variables

Create a `.env` file in the backend directory:

```env
NODE_ENV=development
PORT=3000
FRONTEND_URL=http://localhost:4200
DB_PATH=./database.sqlite
```

## Excel File Format

The Excel file should have the following columns (case-insensitive):
- Title (Mr/Miss)
- Name
- Email
- Phone
- Address
- City
- Country

## Usage Examples

### Create Registration
```bash
curl -X POST http://localhost:3000/api/register \
  -H "Content-Type: application/json" \
  -d '{
    "title": "Mr",
    "name": "John Doe",
    "email": "john@example.com",
    "phoneNumber": "+1234567890",
    "address": "123 Main St",
    "city": "New York",
    "country": "USA"
  }'
```

### Import Excel File
```bash
curl -X POST http://localhost:3000/api/register/import \
  -F "excelFile=@registrations.xlsx"
```

### Download Template
```bash
curl -X GET http://localhost:3000/api/register/template/download \
  -o registration_template.xlsx
```

## Database

The application uses SQLite database with the following schema:

- **id**: UUID (Primary Key)
- **title**: ENUM('Mr', 'Miss')
- **name**: STRING
- **email**: STRING (Unique)
- **phoneNumber**: STRING
- **address**: TEXT
- **city**: STRING
- **country**: STRING
- **source**: ENUM('form', 'excel')
- **createdAt**: TIMESTAMP
- **updatedAt**: TIMESTAMP

## Error Handling

The API returns consistent error responses:

```json
{
  "success": false,
  "message": "Error description",
  "errors": ["Detailed error messages"]
}
```

## File Upload

- Maximum file size: 5MB
- Allowed file types: .xlsx, .xls, .csv
- Files are temporarily stored in the `uploads/` directory
- Files are automatically cleaned up after processing
