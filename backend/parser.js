const XLSX = require('xlsx');

function parseExcel(filePath) {
    const workbook = XLSX.readFile(filePath);
    const resultData = {};

    workbook.SheetNames.forEach(sheetName => {
        const worksheet = workbook.Sheets[sheetName];
        if (!worksheet['!ref']) return;
        
        const range = XLSX.utils.decode_range(worksheet['!ref']);
        const merges = worksheet['!merges'] || [];
        
        // Find the enrollment header row
        let headerRow = -1;
        let colMap = { enroll: -1, name: -1, div: -1, status: -1 };

        for (let r = 0; r <= Math.min(30, range.e.r); r++) {
            let foundEnroll = false;
            for (let c = 0; c <= range.e.c; c++) {
                const cell = worksheet[XLSX.utils.encode_cell({c, r})];
                if (!cell) continue;
                const val = String(cell.v).toUpperCase();
                if (val.includes('ENROLLMENT')) {
                    headerRow = r;
                    colMap.enroll = c;
                    foundEnroll = true;
                } else if (val.includes('NAME OF STUDENT')) {
                    colMap.name = c;
                } else if (val.includes('DIVIS')) {
                    colMap.div = c;
                } else if (val.includes('STATUS')) {
                    colMap.status = c;
                }
            }
            if (foundEnroll) break;
        }

        if (headerRow === -1) return;

        // Subject merges can be in headerRow or rows above it
        const subjectMap = [];
        merges.forEach(merge => {
            if (merge.s.r <= headerRow && merge.e.c > colMap.status) {
                const cell = worksheet[XLSX.utils.encode_cell({ c: merge.s.c, r: merge.s.r })];
                if (cell && cell.v && String(cell.v).trim().length > 5) {
                    const fullText = String(cell.v).trim();
                    let code = '';
                    let name = fullText;
                    const codeMatch = fullText.match(/(\d{8}[A-Z]{2}\d{2})|(\d{2}[A-Z]\d{6}[A-Z]{2}\d{2})/);
                    if (codeMatch) {
                        code = codeMatch[0];
                        name = fullText.replace(code, '').replace(/[()]/g, '').trim();
                    }
                    subjectMap.push({ start: merge.s.c, end: merge.e.c, name, code });
                }
            }
        });

        // Determine component row (could be headerRow or headerRow + 1)
        let compRow = headerRow;
        // Check if headerRow + 1 has more components
        let h1Count = 0;
        for (let c = colMap.status + 1; c <= range.e.c; c++) {
            if (worksheet[XLSX.utils.encode_cell({c, r: headerRow + 1})]) h1Count++;
        }
        if (h1Count > 5) compRow = headerRow + 1;

        const dataStartRow = compRow + 1;

        const componentMap = {};
        for (let c = colMap.status + 1; c <= range.e.c; c++) {
            const headerCell = worksheet[XLSX.utils.encode_cell({ c, r: compRow })];
            if (headerCell && headerCell.v) {
                const text = String(headerCell.v).trim();
                const maxMatch = text.match(/\(Out of (\d+)\)/i);
                const maxMarks = maxMatch ? parseInt(maxMatch[1]) : null;
                const componentName = text.replace(/\(Out of \d+\)/i, '').trim().replace(/\r?\n|\r/g, ' ');
                
                const subject = subjectMap.find(s => c >= s.start && c <= s.end);
                if (subject) {
                    componentMap[c] = {
                        subjectName: subject.name,
                        subjectCode: subject.code,
                        component: componentName,
                        maxMarks: maxMarks
                    };
                }
            }
        }

        for (let r = dataStartRow; r <= range.e.r; r++) {
            const enrollCell = worksheet[XLSX.utils.encode_cell({ c: colMap.enroll, r: r })];
            if (!enrollCell || !enrollCell.v) continue;
            
            const enrollment = String(enrollCell.v).trim();
            if (enrollment.length < 5) continue;

            const studentName = worksheet[XLSX.utils.encode_cell({ c: colMap.name, r: r })]?.v || '';
            const division = worksheet[XLSX.utils.encode_cell({ c: colMap.div, r: r })]?.v || '';
            const status = worksheet[XLSX.utils.encode_cell({ c: colMap.status, r: r })]?.v || '';
            
            if (!resultData[enrollment]) {
                resultData[enrollment] = { enrollment, studentName, division, status, department: sheetName, subjects: [] };
            }
            
            const currentStudent = resultData[enrollment];
            const studentSubjects = {};
            
            for (let c = colMap.status + 1; c <= range.e.c; c++) {
                const colInfo = componentMap[c];
                if (!colInfo) continue;
                
                const scoreCell = worksheet[XLSX.utils.encode_cell({ c, r })];
                let score = scoreCell ? scoreCell.v : null;
                let displayScore = score === null || score === '' ? '-' : (score === 'NA' || score === 'NE' ? 'Absent' : score);
                
                const subKey = colInfo.subjectCode || colInfo.subjectName;
                if (!studentSubjects[subKey]) {
                    studentSubjects[subKey] = {
                        subjectName: colInfo.subjectName,
                        subjectCode: colInfo.subjectCode,
                        evaluations: []
                    };
                }
                studentSubjects[subKey].evaluations.push({
                    component: colInfo.component,
                    obtained: displayScore,
                    maxMarks: colInfo.maxMarks
                });
            }

            Object.values(studentSubjects).forEach(newSub => {
                const existingSub = currentStudent.subjects.find(s => (s.subjectCode && s.subjectCode === newSub.subjectCode) || s.subjectName === newSub.subjectName);
                if (existingSub) {
                    if (newSub.evaluations.length > existingSub.evaluations.length) {
                        existingSub.evaluations = newSub.evaluations;
                    }
                } else {
                    currentStudent.subjects.push(newSub);
                }
            });
        }
    });

    return resultData;
}

module.exports = { parseExcel };
