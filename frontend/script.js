document.addEventListener('DOMContentLoaded', () => {
    const enrollmentInput = document.getElementById('enrollmentInput');
    const searchBtn = document.getElementById('searchBtn');
    const resultSection = document.getElementById('resultSection');
    const errorMessage = document.getElementById('errorMessage');
    const loader = document.getElementById('loader');
    const subjectsGrid = document.getElementById('subjectsGrid');

    // API URL
    // API URL - Uses localhost for development and a production URL when deployed
    const API_BASE_URL = window.location.hostname === 'localhost' || window.location.hostname === '127.0.0.1'
        ? 'http://localhost:5000/api'
        : 'https://your-backend-service.onrender.com/api'; // Replace this with your actual Render/Railway backend URL after deployment

    searchBtn.addEventListener('click', () => {
        const enrollment = enrollmentInput.value.trim();
        if (!enrollment) {
            showError('Please enter an enrollment number.');
            return;
        }
        fetchResult(enrollment);
    });

    enrollmentInput.addEventListener('keypress', (e) => {
        if (e.key === 'Enter') searchBtn.click();
    });

    async function fetchResult(enrollment) {
        try {
            showLoader(true);
            hideResult();
            hideError();

            const response = await fetch(`${API_BASE_URL}/result/${enrollment}`);
            const result = await response.json();

            if (result.success) {
                renderResult(result.data);
            } else {
                showError(result.message);
            }
        } catch (error) {
            console.error('Fetch error:', error);
            showError('Failed to connect to the server. Please ensure the backend is running.');
        } finally {
            showLoader(false);
        }
    }

    function renderResult(data) {
        document.getElementById('studentName').textContent = data.studentName;
        document.getElementById('enrollmentDisplay').textContent = `Enrollment: ${data.enrollment}`;
        document.getElementById('studentDivision').textContent = data.division || 'N/A';
        document.getElementById('studentDept').textContent = data.department || 'N/A';
        document.getElementById('studentStatus').textContent = data.status || 'N/A';

        subjectsGrid.innerHTML = '';

        data.subjects.forEach(subject => {
            const card = document.createElement('div');
            card.className = 'subject-card glass';

            let tableRows = '';
            subject.evaluations.forEach(evaluation => {
                const isAbsent = evaluation.obtained === 'Absent';
                const scoreClass = isAbsent ? 'score-absent' : '';
                
                tableRows += `
                    <tr>
                        <td class="comp-name">${evaluation.component}</td>
                        <td class="comp-score">
                            <span class="score-badge ${scoreClass}">${evaluation.obtained}</span>
                        </td>
                        <td class="comp-max">${evaluation.maxMarks ? evaluation.maxMarks : ''}</td>
                    </tr>
                `;
            });

            card.innerHTML = `
                <div class="subject-header">
                    <span class="code">${subject.subjectCode}</span>
                    <h3>${subject.subjectName}</h3>
                </div>
                <div class="subject-body">
                    <table class="eval-table">
                        <thead>
                            <tr>
                                <th>Component</th>
                                <th style="text-align: right">Obtained</th>
                                <th style="text-align: right">Max</th>
                            </tr>
                        </thead>
                        <tbody>
                            ${tableRows}
                        </tbody>
                    </table>
                </div>
            `;
            subjectsGrid.appendChild(card);
        });

        showResult();
    }

    function showLoader(show) {
        loader.style.display = show ? 'block' : 'none';
    }

    function showResult() {
        resultSection.style.display = 'block';
        resultSection.scrollIntoView({ behavior: 'smooth' });
    }

    function hideResult() {
        resultSection.style.display = 'none';
    }

    function showError(msg) {
        errorMessage.textContent = msg;
    }

    function hideError() {
        errorMessage.textContent = '';
    }

    // Download PDF Functionality
    document.getElementById('downloadPdf').addEventListener('click', async () => {
        const element = document.getElementById('printableArea');
        const opt = {
            margin:       0.5,
            filename:     `Result_${enrollmentInput.value}.pdf`,
            image:        { type: 'jpeg', quality: 0.98 },
            html2canvas:  { scale: 2, useCORS: true, backgroundColor: '#ffffff' },
            jsPDF:        { unit: 'in', format: 'letter', orientation: 'portrait' }
        };

        // Add PDF mode class
        element.classList.add('pdf-mode');
        
        try {
            await html2pdf().set(opt).from(element).save();
        } finally {
            // Remove PDF mode class
            element.classList.remove('pdf-mode');
        }
    });

    // Print Functionality
    document.getElementById('printResult').addEventListener('click', () => {
        window.print();
    });
});
