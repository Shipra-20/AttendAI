# Student Attendance Prediction System

## Features
- Teacher login
- Student login
- Teacher can add students
- Teacher can add subjects
- Teacher can enroll students automatically while marking attendance
- Teacher can mark attendance for multiple students for a date
- Student can see subject-wise attendance
- Student can see attendance history
- Student can predict attendance if the next lecture is attended or missed
- Linear Regression prediction using scikit-learn
- Attendance trend graph using Matplotlib

## Project structure

student-attendance-prediction/
  backend/
    app.py
    requirements.txt
  frontend/
    package.json
    index.html
    src/
      main.jsx
      style.css

## Run backend

cd backend
python -m venv venv

Windows:
venv\Scripts\activate

pip install -r requirements.txt
python app.py

Backend runs at http://localhost:5000

## Run frontend

cd frontend
npm install
npm run dev

Open the Vite URL shown in terminal (normally http://localhost:5173).

## Demo accounts

Teacher:
teacher@example.com
teacher123

Student:
student@example.com
student123

## Prediction logic

If current attendance is P present out of T lectures:

If next lecture is attended:
(P + 1) / (T + 1) * 100

If next lecture is missed:
P / (T + 1) * 100

Linear Regression is additionally trained on the student's attendance-percentage trend and its next-lecture estimate is returned. The exact what-if percentage is shown as the primary result because it is mathematically exact for one known next lecture.

## Important

This is an evaluation-ready base project. For production, add:
- refresh tokens
- stronger role/permission management
- teacher-to-subject ownership
- input validation
- database migrations
- QR attendance
- deployment environment variables
