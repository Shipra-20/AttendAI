
# AttendAI – Student Attendance Management and Prediction System

AttendAI is a web-based Student Attendance Management and Prediction System developed using React, Flask, MySQL, and Machine Learning. It helps students monitor their attendance, allows teachers to manage attendance records, and provides administrators with tools to manage students and subjects.

The system uses Linear Regression to analyze attendance trends and help students understand their future attendance possibilities.

## Features

### 1. Student Dashboard
- Student login and registration.
- OTP-based attendance verification.
- Current attendance percentage.
- Subject-wise attendance summary.
- Attendance risk status.
- Future Attendance Calculator to calculate projected attendance.
- Linear Regression graph to visualize attendance trends.
- Subject-wise attendance history.

### 2. Teacher Dashboard
- Teacher login and registration.
- View total number of students.
- View the number of students at risk in a selected subject.
- Select subjects and manage attendance.
- Mark attendance manually.
- Start and manage OTP-based attendance sessions.
- Monitor attendance records.

### 3. Admin Dashboard
- Separate admin login.
- View total registered students.
- View total available subjects.
- Add new students.
- Add new subjects.
- Manage student and subject information.

## Technology Stack

**Frontend**
- React.js
- JavaScript
- HTML
- CSS
- Axios

**Backend**
- Python
- Flask
- Flask REST API
- JWT Authentication

**Database**
- MySQL

**Machine Learning and Visualization**
- Scikit-learn
- Linear Regression
- Matplotlib
- Pandas
- NumPy

## Project Structure

```text
AttendAI/
│
├── frontend/
│   └── src/
│       ├── main.jsx
│       └── style.css
│
├── backend/
│   ├── app.py
│   ├── routes/
│   ├── models/
│   └── requirements.txt
│
└── README.md
```

## Installation and Setup

### 1. Clone the Repository

```bash
git clone <YOUR_REPOSITORY_URL>
cd AttendAI
```

### 2. Backend Setup

Navigate to the backend folder:

```bash
cd backend
```

Create a virtual environment:

```bash
python -m venv venv
```

Activate the virtual environment:

**Windows:**
```bash
venv\Scripts\activate
```

Install dependencies:

```bash
pip install -r requirements.txt
```

### 3. MySQL Database Setup

Open MySQL Workbench and create the database:

```sql
CREATE DATABASE student_attendance;
```

Configure the database connection details in the backend configuration.

Run the backend:

```bash
python app.py
```

The Flask backend will run at:

```text
http://localhost:5000
```

### 4. Frontend Setup

Open another terminal and navigate to the frontend folder:

```bash
cd frontend
```

Install dependencies:

```bash
npm install
```

Start the React application:

```bash
npm run dev
```

The frontend will run at the local development URL displayed in the terminal.

## Admin Account Setup

An admin account can be created directly in the MySQL database.

The admin role should be assigned through the database rather than public registration.

Example:

```sql
UPDATE user
SET role = 'admin'
WHERE email = 'admin@example.com';
```

Public registration supports only Student and Teacher roles.

## Machine Learning – Linear Regression

AttendAI uses Linear Regression to analyze historical attendance percentages and identify attendance trends.

The regression graph displays:
- Actual attendance trend.
- Linear Regression trend line.
- Predicted future attendance.
- 75% attendance requirement.
- Calculator-based projected attendance.

The Future Attendance Calculator also calculates the expected attendance percentage based on the number of upcoming lectures a student plans to attend or miss.

## OTP-Based Attendance

The system provides OTP-based attendance verification.

- Teachers can start an attendance session.
- A time-based OTP is generated.
- Students enter the OTP to mark their attendance.
- OTP validity is limited to a defined time period.
- Attendance records are stored in the MySQL database.

## Authentication and Security

- Role-based authentication for Admin, Teacher, and Student.
- JWT-based authentication.
- Password hashing.
- Protected dashboard access.
- Admin-only student and subject management.

## Future Enhancements

- Attendance notifications.
- Advanced machine learning models.
- Automated attendance reports.
- Improved analytics and visualizations.
- Mobile-friendly interface.

## Contributors

This project was developed as a group academic project.

1. Shipra Arora
2. Shubhi Govil
3. Swastik Jindal
4. Tanish Madaan

## Project Objective

The main objective of AttendAI is to simplify attendance management, improve transparency, and help students maintain the required attendance percentage through data analysis and machine learning-based predictions.
