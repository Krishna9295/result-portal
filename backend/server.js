const express = require('express');
const cors = require('cors');
const path = require('path');
const { parseExcel } = require('./parser');

const app = express();
const PORT = process.env.PORT || 5000;

app.use(cors());
app.use(express.json());

// Pre-load data
const excelPath = path.join(__dirname, 'assets', 'student_results.xlsx');
let studentData = {};

try {
    console.log('Parsing Excel file...');
    studentData = parseExcel(excelPath);
    console.log('Excel parsing complete.');
} catch (error) {
    console.error('Error parsing Excel:', error);
}

// API Route to search student
app.get('/api/result/:enrollment', (req, res) => {
    const enrollment = req.params.enrollment.trim();
    const student = studentData[enrollment];
    
    if (student) {
        res.json({ success: true, data: student });
    } else {
        res.status(404).json({ success: false, message: 'Student not found. Please check the enrollment number.' });
    }
});

// Health check
app.get('/api/health', (req, res) => {
    res.json({ status: 'OK', studentsLoaded: Object.keys(studentData).length });
});

// Export the app for Netlify functions
module.exports = app;

// Only listen if this file is run directly (not as a module)
if (require.main === module) {
    app.listen(PORT, () => {
        console.log(`Server is running on port ${PORT}`);
    });
}
