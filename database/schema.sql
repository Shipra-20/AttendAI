CREATE DATABASE IF NOT EXISTS student_attendance;
USE student_attendance;

CREATE TABLE IF NOT EXISTS users (
    id INT PRIMARY KEY AUTO_INCREMENT,
    name VARCHAR(100) NOT NULL,
    email VARCHAR(120) NOT NULL UNIQUE,
    password_hash VARCHAR(255) NOT NULL,
    role ENUM('student','teacher') NOT NULL DEFAULT 'student',
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS subjects (
    id INT PRIMARY KEY AUTO_INCREMENT,
    name VARCHAR(100) NOT NULL,
    code VARCHAR(30) NOT NULL UNIQUE,
    semester VARCHAR(20) DEFAULT '5'
);

CREATE TABLE IF NOT EXISTS enrollments (
    id INT PRIMARY KEY AUTO_INCREMENT,
    student_id INT NOT NULL,
    subject_id INT NOT NULL,
    UNIQUE KEY unique_enrollment(student_id,subject_id),
    FOREIGN KEY(student_id) REFERENCES users(id) ON DELETE CASCADE,
    FOREIGN KEY(subject_id) REFERENCES subjects(id) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS attendance (
    id INT PRIMARY KEY AUTO_INCREMENT,
    student_id INT NOT NULL,
    subject_id INT NOT NULL,
    attendance_date DATE NOT NULL,
    status ENUM('present','absent') NOT NULL,
    UNIQUE KEY unique_attendance(student_id,subject_id,attendance_date),
    FOREIGN KEY(student_id) REFERENCES users(id) ON DELETE CASCADE,
    FOREIGN KEY(subject_id) REFERENCES subjects(id) ON DELETE CASCADE
);

-- Demo passwords are: teacher123 and student123.
INSERT IGNORE INTO users(name,email,password_hash,role) VALUES
('Demo Teacher','teacher@example.com',
'$2b$12$LQv3c1yqBWVHxkd0LHAkCOYJxYg1sYq4q8V0vH7YpJxM2M0d4XQeS','teacher'),
('Demo Student','student@example.com',
'$2b$12$LQv3c1yqBWVHxkd0LHAkCOYJxYg1sYq4q8V0vH7YpJxM2M0d4XQeS','student');

INSERT IGNORE INTO subjects(name,code,semester) VALUES
('Programming Abstractions using Java','PAUJ','5'),
('Database Management System','DBMS','5'),
('Artificial Intelligence and Machine Learning','AIML','5');
