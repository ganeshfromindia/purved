const express = require('express');
const router = express.Router();
const RegistrationController = require('../controllers/registrationController');
const upload = require('../middleware/upload');

// Registration routes
router.post('/', RegistrationController.createRegistration);
router.get('/', RegistrationController.getAllRegistrations);
router.get('/:id', RegistrationController.getRegistrationById);
router.put('/:id', RegistrationController.updateRegistration);
router.delete('/:id', RegistrationController.deleteRegistration);

// Excel import routes
router.post('/import', upload.single('excelFile'), RegistrationController.importExcel);
router.get('/template/download', RegistrationController.downloadTemplate);

module.exports = router;
