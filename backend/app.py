
import os
import io
import hmac
import hashlib
import secrets
import time
from datetime import date, datetime, timedelta
from urllib.parse import quote_plus

from flask import Flask, request, jsonify, send_file
from flask_cors import CORS
from flask_sqlalchemy import SQLAlchemy
from flask_jwt_extended import (
    JWTManager,
    create_access_token,
    jwt_required,
    get_jwt_identity
)
from werkzeug.security import generate_password_hash, check_password_hash
from sklearn.linear_model import LinearRegression

import matplotlib
matplotlib.use("Agg")
import matplotlib.pyplot as plt


# --------------------------------------------------
# APPLICATION CONFIGURATION
# --------------------------------------------------

app = Flask(__name__)

MYSQL_HOST = os.getenv("MYSQL_HOST", "localhost")
MYSQL_PORT = os.getenv("MYSQL_PORT", "3306")
MYSQL_USER = os.getenv("MYSQL_USER", "root")
MYSQL_PASSWORD = os.getenv("MYSQL_PASSWORD", "")
MYSQL_DATABASE = os.getenv("MYSQL_DATABASE", "student_attendance")

app.config["SQLALCHEMY_DATABASE_URI"] = (
    f"mysql+pymysql://{quote_plus(MYSQL_USER)}:"
    f"{quote_plus(MYSQL_PASSWORD)}@{MYSQL_HOST}:{MYSQL_PORT}/"
    f"{MYSQL_DATABASE}"
)

app.config["SQLALCHEMY_TRACK_MODIFICATIONS"] = False

app.config["JWT_SECRET_KEY"] = os.getenv(
    "JWT_SECRET_KEY",
    "change-this-secret-before-deployment"
)

app.config["JWT_ACCESS_TOKEN_EXPIRES"] = timedelta(days=30)

db = SQLAlchemy(app)
jwt = JWTManager(app)

CORS(app)


# --------------------------------------------------
# DATABASE MODELS
# --------------------------------------------------

class User(db.Model):
    id = db.Column(db.Integer, primary_key=True)
    name = db.Column(db.String(100), nullable=False)
    email = db.Column(db.String(120), unique=True, nullable=False)
    password = db.Column(db.String(255), nullable=False)
    role = db.Column(db.String(20), nullable=False, default="student")


class Subject(db.Model):
    id = db.Column(db.Integer, primary_key=True)
    name = db.Column(db.String(100), nullable=False)
    code = db.Column(db.String(30), unique=True, nullable=False)


class Enrollment(db.Model):
    id = db.Column(db.Integer, primary_key=True)
    student_id = db.Column(
        db.Integer, db.ForeignKey("user.id"), nullable=False
    )
    subject_id = db.Column(
        db.Integer, db.ForeignKey("subject.id"), nullable=False
    )


class LectureSession(db.Model):
    __tablename__ = "lecture_session"

    id = db.Column(db.Integer, primary_key=True)
    subject_id = db.Column(
        db.Integer, db.ForeignKey("subject.id"), nullable=False
    )
    teacher_id = db.Column(
        db.Integer, db.ForeignKey("user.id"), nullable=False
    )
    lecture_date = db.Column(db.Date, nullable=False)
    lecture_number = db.Column(db.Integer, nullable=False)
    attendance_method = db.Column(db.String(10), default="manual")
    otp_secret = db.Column(db.String(255))
    started_at = db.Column(db.DateTime, default=datetime.utcnow)
    ended_at = db.Column(db.DateTime)


class Attendance(db.Model):
    id = db.Column(db.Integer, primary_key=True)
    student_id = db.Column(
        db.Integer, db.ForeignKey("user.id"), nullable=False
    )
    subject_id = db.Column(
        db.Integer, db.ForeignKey("subject.id"), nullable=False
    )
    attendance_date = db.Column(db.String(20), nullable=False)
    status = db.Column(db.String(10), nullable=False)
    lecture_id = db.Column(
        db.Integer,
        db.ForeignKey("lecture_session.id"),
        nullable=True
    )


# --------------------------------------------------
# AUTHENTICATION HELPERS
# --------------------------------------------------

def current_user():
    user_id = get_jwt_identity()

    if not user_id:
        return None

    try:
        user = db.session.get(User, int(user_id))
    except (ValueError, TypeError):
        return None

    if not user:
        return None

    return {
        "id": user.id,
        "role": user.role
    }


def require_teacher():
    user = current_user()

    if not user or user["role"] != "teacher":
        return jsonify({
            "message": "Teacher access required"
        }), 403

    return None


def require_admin():
    user = current_user()

    if not user or user["role"] != "admin":
        return jsonify({
            "message": "Admin access required"
        }), 403

    return None


def require_student():
    user = current_user()

    if not user or user["role"] != "student":
        return jsonify({
            "message": "Student access required"
        }), 403

    return None


def get_lecture(lecture_id):
    return db.session.get(LectureSession, lecture_id)


def create_lecture(subject_id, teacher_id, lecture_date, method):
    latest = db.session.query(
        db.func.max(LectureSession.lecture_number)
    ).filter_by(
        subject_id=subject_id,
        lecture_date=lecture_date
    ).scalar()

    lecture = LectureSession(
        subject_id=subject_id,
        teacher_id=teacher_id,
        lecture_date=lecture_date,
        lecture_number=(latest or 0) + 1,
        attendance_method=method
    )

    db.session.add(lecture)
    db.session.flush()

    return lecture


# --------------------------------------------------
# OTP HELPERS - 120 SECOND VALIDITY
# --------------------------------------------------

def generate_otp(lecture):
    counter = int(time.time() // 120)

    message = f"{lecture.id}:{counter}".encode()

    secret = (
        app.config["JWT_SECRET_KEY"] + lecture.otp_secret
    ).encode()

    digest = hmac.new(
        secret,
        message,
        hashlib.sha256
    ).hexdigest()

    return str(int(digest[:12], 16) % 1000000).zfill(6)


def otp_remaining_seconds():
    return 120 - (int(time.time()) % 120)


def verify_otp(lecture, entered_otp):
    if not entered_otp or not str(entered_otp).isdigit():
        return False

    if len(str(entered_otp)) != 6:
        return False

    expected = generate_otp(lecture)

    return hmac.compare_digest(
        expected,
        str(entered_otp)
    )


def student_is_enrolled(student_id, subject_id):
    return Enrollment.query.filter_by(
        student_id=student_id,
        subject_id=subject_id
    ).first() is not None


# --------------------------------------------------
# AUTHENTICATION ROUTES
# --------------------------------------------------

@app.route("/api/auth/register", methods=["POST"])
def register():
    data = request.get_json(silent=True) or {}

    name = data.get("name")
    email = data.get("email")
    password = data.get("password")
    role = (data.get("role") or "student").strip().lower()

    if not all([name, email, password]):
        return jsonify({
            "message": "Name, email and password are required"
        }), 400

    if role not in ("student", "teacher"):
        return jsonify({
            "message": "Role must be either student or teacher"
        }), 400

    if User.query.filter_by(email=email).first():
        return jsonify({
            "message": "Email already exists"
        }), 409

    user = User(
        name=name,
        email=email,
        password=generate_password_hash(password),
        role=role
    )

    db.session.add(user)
    db.session.commit()

    return jsonify({
        "message": "Registered successfully"
    }), 201


@app.route("/api/auth/login", methods=["POST"])
def login():
    data = request.get_json(silent=True) or {}

    user = User.query.filter_by(
        email=data.get("email")
    ).first()

    if not user or not check_password_hash(
        user.password,
        data.get("password", "")
    ):
        return jsonify({
            "message": "Invalid email or password"
        }), 401

    token = create_access_token(
        identity=str(user.id),
        additional_claims={"role": user.role},
        expires_delta=timedelta(days=30)
    )

    return jsonify({
        "token": token,
        "user": {
            "id": user.id,
            "name": user.name,
            "email": user.email,
            "role": user.role
        }
    }), 200


# --------------------------------------------------
# CHECK LOGGED-IN USER
# --------------------------------------------------

@app.route("/api/auth/me", methods=["GET"])
@jwt_required()
def get_logged_in_user():
    user = current_user()

    if not user:
        return jsonify({
            "message": "User not found"
        }), 404

    return jsonify(user), 200


# --------------------------------------------------
# SUBJECT ROUTES
# --------------------------------------------------

@app.route("/api/subjects", methods=["GET"])
@jwt_required()
def subjects():
    return jsonify([
        {
            "id": s.id,
            "name": s.name,
            "code": s.code
        }
        for s in Subject.query.all()
    ])


@app.route("/api/subjects", methods=["POST"])
@jwt_required()
def add_subject():
    error = require_admin()
    if error:
        return error

    data = request.get_json(silent=True) or {}

    name = data.get("name")
    code = data.get("code")

    if not name or not code:
        return jsonify({
            "message": "Name and code are required"
        }), 400

    if Subject.query.filter_by(code=code).first():
        return jsonify({
            "message": "Subject code already exists"
        }), 409

    subject = Subject(name=name, code=code)

    db.session.add(subject)
    db.session.commit()

    return jsonify({
        "id": subject.id,
        "name": subject.name,
        "code": subject.code
    }), 201


# --------------------------------------------------
# STUDENT MANAGEMENT
# --------------------------------------------------

@app.route("/api/students", methods=["GET"])
@jwt_required()
def students():
    user = current_user()
    if not user or user["role"] not in ("teacher", "admin"):
        return jsonify({
            "message": "Teacher or admin access required"
        }), 403

    return jsonify([
        {
            "id": s.id,
            "name": s.name,
            "email": s.email
        }
        for s in User.query.filter_by(role="student").all()
    ])


@app.route("/api/students", methods=["POST"])
@jwt_required()
def add_student():
    error = require_admin()
    if error:
        return error

    data = request.get_json(silent=True) or {}

    name = data.get("name")
    email = data.get("email")
    password = data.get("password")

    if not all([name, email, password]):
        return jsonify({
            "message": "Name, email and password are required"
        }), 400

    if User.query.filter_by(email=email).first():
        return jsonify({
            "message": "Email already exists"
        }), 409

    student = User(
        name=name,
        email=email,
        password=generate_password_hash(password),
        role="student"
    )

    db.session.add(student)
    db.session.commit()

    return jsonify({
        "id": student.id,
        "name": student.name,
        "email": student.email
    }), 201


# --------------------------------------------------
# ENROLLMENT
# --------------------------------------------------

@app.route("/api/enroll", methods=["POST"])
@jwt_required()
def enroll():
    error = require_teacher()
    if error:
        return error

    data = request.get_json(silent=True) or {}

    student_id = data.get("student_id")
    subject_id = data.get("subject_id")

    if not student_id or not subject_id:
        return jsonify({
            "message": "Student ID and subject ID are required"
        }), 400

    student = User.query.filter_by(
        id=student_id,
        role="student"
    ).first()

    subject = db.session.get(Subject, subject_id)

    if not student or not subject:
        return jsonify({
            "message": "Student or subject not found"
        }), 404

    if Enrollment.query.filter_by(
        student_id=student_id,
        subject_id=subject_id
    ).first():
        return jsonify({
            "message": "Already enrolled"
        }), 409

    db.session.add(Enrollment(
        student_id=student_id,
        subject_id=subject_id
    ))

    db.session.commit()

    return jsonify({
        "message": "Student enrolled successfully"
    }), 201


# --------------------------------------------------
# CREATE A MANUAL LECTURE
# --------------------------------------------------

@app.route("/api/lectures", methods=["POST"])
@jwt_required()
def create_manual_lecture():
    error = require_teacher()
    if error:
        return error

    data = request.get_json(silent=True) or {}

    subject_id = data.get("subject_id")
    lecture_date_text = data.get("date") or str(date.today())

    subject = db.session.get(Subject, subject_id)

    if not subject:
        return jsonify({
            "message": "Subject not found"
        }), 404

    try:
        lecture_date = date.fromisoformat(lecture_date_text)
    except (ValueError, TypeError):
        return jsonify({
            "message": "Date must be YYYY-MM-DD"
        }), 400

    lecture = create_lecture(
        subject_id,
        current_user()["id"],
        lecture_date,
        "manual"
    )

    db.session.commit()

    return jsonify({
        "message": "Lecture created",
        "lecture_id": lecture.id,
        "lecture_number": lecture.lecture_number,
        "subject_id": lecture.subject_id,
        "date": str(lecture.lecture_date),
        "method": lecture.attendance_method
    }), 201


# --------------------------------------------------
# MANUAL SINGLE ATTENDANCE
# --------------------------------------------------

@app.route("/api/attendance", methods=["POST"])
@jwt_required()
def add_attendance():
    error = require_teacher()
    if error:
        return error

    data = request.get_json(silent=True) or {}

    student_id = data.get("student_id")
    subject_id = data.get("subject_id")
    lecture_id = data.get("lecture_id")
    status = data.get("status")

    if not all([student_id, subject_id, lecture_id]):
        return jsonify({
            "message": "Student ID, subject ID and lecture ID are required"
        }), 400

    if status not in ["present", "absent"]:
        return jsonify({
            "message": "Invalid attendance status"
        }), 400

    lecture = get_lecture(lecture_id)

    if not lecture or lecture.subject_id != int(subject_id):
        return jsonify({
            "message": "Lecture not found for this subject"
        }), 404

    if lecture.attendance_method != "manual":
        return jsonify({
            "message": "This lecture uses OTP attendance"
        }), 400

    student = User.query.filter_by(
        id=student_id,
        role="student"
    ).first()

    if not student:
        return jsonify({
            "message": "Student not found"
        }), 404

    if not student_is_enrolled(student_id, subject_id):
        db.session.add(Enrollment(
            student_id=student_id,
            subject_id=subject_id
        ))

    existing = Attendance.query.filter_by(
        student_id=student_id,
        subject_id=subject_id,
        lecture_id=lecture_id
    ).first()

    if existing:
        existing.status = status
    else:
        db.session.add(Attendance(
            student_id=student_id,
            subject_id=subject_id,
            lecture_id=lecture_id,
            attendance_date=str(lecture.lecture_date),
            status=status
        ))

    db.session.commit()

    return jsonify({
        "message": "Attendance saved successfully"
    })


# --------------------------------------------------
# MANUAL BULK ATTENDANCE
# --------------------------------------------------

@app.route("/api/attendance/bulk", methods=["POST"])
@jwt_required()
def bulk_attendance():
    error = require_teacher()
    if error:
        return error

    data = request.get_json(silent=True) or {}

    subject_id = data.get("subject_id")
    lecture_id = data.get("lecture_id")
    records = data.get("records", [])

    if not subject_id or not lecture_id:
        return jsonify({
            "message": "Subject ID and lecture ID are required"
        }), 400

    lecture = get_lecture(lecture_id)

    if not lecture or lecture.subject_id != int(subject_id):
        return jsonify({
            "message": "Lecture not found"
        }), 404

    if lecture.attendance_method != "manual":
        return jsonify({
            "message": "This lecture uses OTP attendance"
        }), 400

    if not isinstance(records, list) or not records:
        return jsonify({
            "message": "Attendance records are required"
        }), 400

    for record in records:
        student_id = record.get("student_id")
        status = record.get("status")

        if status not in ["present", "absent"]:
            continue

        student = User.query.filter_by(
            id=student_id,
            role="student"
        ).first()

        if not student:
            continue

        if not student_is_enrolled(student_id, subject_id):
            db.session.add(Enrollment(
                student_id=student_id,
                subject_id=subject_id
            ))

        existing = Attendance.query.filter_by(
            student_id=student_id,
            subject_id=subject_id,
            lecture_id=lecture_id
        ).first()

        if existing:
            existing.status = status
        else:
            db.session.add(Attendance(
                student_id=student_id,
                subject_id=subject_id,
                lecture_id=lecture_id,
                attendance_date=str(lecture.lecture_date),
                status=status
            ))

    db.session.commit()

    return jsonify({
        "message": "Attendance saved for this lecture"
    })


# --------------------------------------------------
# START OTP LECTURE
# --------------------------------------------------

@app.route("/api/otp/start", methods=["POST"])
@jwt_required()
def start_otp():
    error = require_teacher()
    if error:
        return error

    data = request.get_json(silent=True) or {}

    subject_id = data.get("subject_id")
    lecture_date_text = data.get("date") or str(date.today())

    if not db.session.get(Subject, subject_id):
        return jsonify({
            "message": "Subject not found"
        }), 404

    try:
        lecture_date = date.fromisoformat(lecture_date_text)
    except (ValueError, TypeError):
        return jsonify({
            "message": "Date must be YYYY-MM-DD"
        }), 400

    lecture = create_lecture(
        subject_id,
        current_user()["id"],
        lecture_date,
        "otp"
    )

    lecture.otp_secret = secrets.token_hex(32)

    db.session.commit()

    return jsonify({
        "message": "OTP attendance started",
        "lecture_id": lecture.id,
        "lecture_number": lecture.lecture_number,
        "otp": generate_otp(lecture),
        "remaining_seconds": otp_remaining_seconds()
    }), 201


# --------------------------------------------------
# GET CURRENT OTP
# --------------------------------------------------

@app.route("/api/otp/current", methods=["GET"])
@jwt_required()
def current_otp():
    error = require_teacher()
    if error:
        return error

    lecture_id = request.args.get("lecture_id", type=int)
    lecture = get_lecture(lecture_id)

    if not lecture or lecture.teacher_id != current_user()["id"]:
        return jsonify({
            "message": "Lecture not found"
        }), 404

    if lecture.attendance_method != "otp" or lecture.ended_at:
        return jsonify({
            "message": "OTP session is not active"
        }), 400

    return jsonify({
        "lecture_id": lecture.id,
        "lecture_number": lecture.lecture_number,
        "otp": generate_otp(lecture),
        "remaining_seconds": otp_remaining_seconds()
    })


# --------------------------------------------------
# STOP OTP LECTURE
# --------------------------------------------------

@app.route("/api/otp/stop", methods=["POST"])
@jwt_required()
def stop_otp():
    error = require_teacher()
    if error:
        return error

    data = request.get_json(silent=True) or {}
    lecture = get_lecture(data.get("lecture_id"))

    if not lecture or lecture.teacher_id != current_user()["id"]:
        return jsonify({
            "message": "Lecture not found"
        }), 404

    if lecture.attendance_method != "otp":
        return jsonify({
            "message": "This is not an OTP lecture"
        }), 400

    lecture.ended_at = datetime.utcnow()
    db.session.commit()

    return jsonify({
        "message": "OTP attendance stopped"
    })


# --------------------------------------------------
# STUDENT VERIFY OTP
# --------------------------------------------------

@app.route("/api/otp/verify", methods=["POST"])
@jwt_required()
def verify_student_otp():
    error = require_student()
    if error:
        return error

    data = request.get_json(silent=True) or {}

    subject_id = data.get("subject_id")
    lecture_id = data.get("lecture_id")
    entered_otp = str(data.get("otp", "")).strip()

    if not all([subject_id, lecture_id, entered_otp]):
        return jsonify({
            "message": "Subject, lecture and OTP are required"
        }), 400

    try:
        subject_id = int(subject_id)
        lecture_id = int(lecture_id)
    except (ValueError, TypeError):
        return jsonify({
            "message": "Invalid subject or lecture ID"
        }), 400

    lecture = get_lecture(lecture_id)

    if not lecture or lecture.subject_id != subject_id:
        return jsonify({
            "message": "Lecture not found"
        }), 404

    if lecture.attendance_method != "otp" or lecture.ended_at:
        return jsonify({
            "message": "OTP session has ended"
        }), 400

    student_id = current_user()["id"]

    if not student_is_enrolled(student_id, subject_id):
        return jsonify({
            "message": "You are not enrolled in this subject"
        }), 403

    if not verify_otp(lecture, entered_otp):
        return jsonify({
            "message": "Invalid or expired OTP"
        }), 400

    existing = Attendance.query.filter_by(
        student_id=student_id,
        subject_id=subject_id,
        lecture_id=lecture_id
    ).first()

    if existing:
        return jsonify({
            "message": "Attendance already marked for this lecture"
        }), 409

    db.session.add(Attendance(
        student_id=student_id,
        subject_id=subject_id,
        lecture_id=lecture_id,
        attendance_date=str(lecture.lecture_date),
        status="present"
    ))

    db.session.commit()

    return jsonify({
        "message": "Attendance marked present successfully",
        "lecture_id": lecture.id,
        "lecture_number": lecture.lecture_number
    }), 201


# --------------------------------------------------
# STUDENT ATTENDANCE HISTORY
# --------------------------------------------------

@app.route("/api/student/attendance", methods=["GET"])
@jwt_required()
def student_attendance():
    error = require_student()
    if error:
        return error

    user = current_user()
    subject_id = request.args.get("subject_id", type=int)

    query = Attendance.query.filter_by(
        student_id=user["id"]
    )

    if subject_id:
        query = query.filter_by(subject_id=subject_id)

    rows = query.order_by(
        Attendance.attendance_date.desc(),
        Attendance.id.desc()
    ).all()

    result = []

    for row in rows:
        subject = db.session.get(Subject, row.subject_id)
        lecture = get_lecture(row.lecture_id) if row.lecture_id else None

        result.append({
            "id": row.id,
            "subject_id": row.subject_id,
            "subject": subject.name if subject else "",
            "code": subject.code if subject else "",
            "date": row.attendance_date,
            "status": row.status,
            "lecture_id": row.lecture_id,
            "lecture_number": (
                lecture.lecture_number if lecture else None
            ),
            "method": (
                lecture.attendance_method if lecture else "legacy"
            )
        })

    return jsonify(result)


# --------------------------------------------------
# STUDENT ATTENDANCE SUMMARY
# --------------------------------------------------

@app.route("/api/student/summary", methods=["GET"])
@jwt_required()
def student_summary():
    error = require_student()
    if error:
        return error

    student_id = current_user()["id"]

    enrollments = Enrollment.query.filter_by(
        student_id=student_id
    ).all()

    attendance_rows = Attendance.query.filter_by(
        student_id=student_id
    ).all()

    subject_ids = {e.subject_id for e in enrollments}
    subject_ids.update(row.subject_id for row in attendance_rows)

    result = []

    for subject_id in sorted(subject_ids):
        subject = db.session.get(Subject, subject_id)

        if not subject:
            continue

        rows = Attendance.query.filter_by(
            student_id=student_id,
            subject_id=subject_id
        ).all()

        total = len(rows)
        present = sum(
            1 for row in rows
            if row.status.lower() == "present"
        )
        absent = total - present

        percentage = round(
            (present / total) * 100, 2
        ) if total else 0

        result.append({
            "subject_id": subject.id,
            "subject": subject.name,
            "code": subject.code,
            "present": present,
            "absent": absent,
            "total": total,
            "percentage": percentage
        })

    return jsonify(result), 200


# --------------------------------------------------
# ATTENDANCE PREDICTION USING LINEAR REGRESSION
# --------------------------------------------------

@app.route("/api/predict", methods=["POST"])
@jwt_required()
def predict():
    error = require_student()
    if error:
        return error

    data = request.get_json(silent=True) or {}

    subject_id = data.get("subject_id")
    next_status = data.get("next_status")

    if not subject_id:
        return jsonify({
            "message": "Subject ID is required"
        }), 400

    if next_status not in ["present", "absent"]:
        return jsonify({
            "message": "next_status must be present or absent"
        }), 400

    student_id = current_user()["id"]

    if not student_is_enrolled(student_id, subject_id):
        return jsonify({
            "message": "You are not enrolled in this subject"
        }), 404

    rows = Attendance.query.filter_by(
        student_id=student_id,
        subject_id=subject_id
    ).order_by(
        Attendance.attendance_date.asc(),
        Attendance.id.asc()
    ).all()

    total = len(rows)

    present = sum(
        1 for row in rows
        if row.status == "present"
    )

    current_pct = (present / total) * 100 if total else 0

    new_total = total + 1

    new_present = present + (
        1 if next_status == "present" else 0
    )

    exact_pct = (new_present / new_total) * 100

    if total >= 2:
        X = []
        y = []
        cumulative_present = 0

        for index, row in enumerate(rows, 1):
            if row.status == "present":
                cumulative_present += 1

            X.append([index])
            y.append(
                (cumulative_present / index) * 100
            )

        model = LinearRegression()
        model.fit(X, y)

        regression_prediction = float(
            model.predict([[new_total]])[0]
        )
    else:
        regression_prediction = exact_pct

    return jsonify({
        "current_percentage": round(current_pct, 2),
        "after_lecture_percentage": round(exact_pct, 2),
        "linear_regression_prediction": round(
            regression_prediction, 2
        ),
        "lectures_completed": total,
        "present": present,
        "next_status": next_status
    })


# --------------------------------------------------
# STUDENT ATTENDANCE GRAPH
# --------------------------------------------------

@app.route("/api/student/plot", methods=["GET"])
@jwt_required()
def plot():
    error = require_student()
    if error:
        return error

    subject_id = request.args.get("subject_id", type=int)

    if not subject_id:
        return jsonify({
            "message": "Subject ID is required"
        }), 400

    rows = Attendance.query.filter_by(
        student_id=current_user()["id"],
        subject_id=subject_id
    ).order_by(
        Attendance.attendance_date.asc(),
        Attendance.id.asc()
    ).all()

    if not rows:
        return jsonify({
            "message": "No attendance data available"
        }), 404

    x = []
    y = []
    cumulative_present = 0

    for index, row in enumerate(rows, 1):
        if row.status == "present":
            cumulative_present += 1

        x.append(index)
        y.append(
            (cumulative_present / index) * 100
        )

    plt.figure(figsize=(8, 4))
    plt.plot(
        x, y,
        marker="o",
        label="Attendance percentage"
    )
    plt.axhline(
        75,
        linestyle="--",
        label="75% target"
    )
    plt.xlabel("Lectures completed")
    plt.ylabel("Attendance percentage")
    plt.title("Student Attendance Trend")
    plt.ylim(0, 105)
    plt.legend()
    plt.grid(True, alpha=0.3)
    plt.tight_layout()

    buffer = io.BytesIO()

    plt.savefig(buffer, format="png")
    plt.close()

    buffer.seek(0)

    return send_file(
        buffer,
        mimetype="image/png"
    )


# --------------------------------------------------
# STUDENT LINEAR REGRESSION GRAPH FOR FUTURE CALCULATOR
# --------------------------------------------------

@app.route("/api/student/regression-plot", methods=["GET"])
@jwt_required()
def student_regression_plot():
    error = require_student()
    if error:
        return error

    subject_id = request.args.get("subject_id", type=int)
    lectures_to_attend = request.args.get(
        "lectures_to_attend", default=0, type=int
    )
    lectures_to_miss = request.args.get(
        "lectures_to_miss", default=0, type=int
    )

    if not subject_id:
        return jsonify({
            "message": "Subject ID is required"
        }), 400

    if lectures_to_attend is None or lectures_to_miss is None:
        return jsonify({
            "message": "Future lecture counts must be whole numbers"
        }), 400

    if lectures_to_attend < 0 or lectures_to_miss < 0:
        return jsonify({
            "message": "Future lecture counts cannot be negative"
        }), 400

    student_id = current_user()["id"]

    if not student_is_enrolled(student_id, subject_id):
        return jsonify({
            "message": "You are not enrolled in this subject"
        }), 404

    rows = Attendance.query.filter_by(
        student_id=student_id,
        subject_id=subject_id
    ).order_by(
        Attendance.attendance_date.asc(),
        Attendance.id.asc()
    ).all()

    if not rows:
        return jsonify({
            "message": "Add attendance records to generate a regression graph"
        }), 404

    x = []
    y = []
    cumulative_present = 0

    for index, row in enumerate(rows, 1):
        if row.status.lower() == "present":
            cumulative_present += 1

        x.append(index)
        y.append((cumulative_present / index) * 100)

    total = len(rows)
    present = sum(
        1 for row in rows if row.status.lower() == "present"
    )

    future_total = total + lectures_to_attend + lectures_to_miss
    future_present = present + lectures_to_attend
    projected_percentage = (
        (future_present / future_total) * 100
        if future_total > 0 else 0
    )

    plt.figure(figsize=(9, 4.8))
    plt.plot(
        x, y,
        marker="o",
        linewidth=2,
        label="Actual cumulative attendance"
    )

    max_x = max(future_total, total)

    if total >= 2:
        model = LinearRegression()
        model.fit([[value] for value in x], y)

        regression_x = list(range(1, max_x + 1))
        regression_y = [
            max(0, min(100, float(model.predict([[value]])[0])))
            for value in regression_x
        ]

        plt.plot(
            regression_x,
            regression_y,
            linestyle="--",
            linewidth=2,
            label="Linear Regression trend"
        )

        regression_prediction = float(
            model.predict([[future_total]])[0]
        )
        regression_prediction = max(
            0, min(100, regression_prediction)
        )

        plt.scatter(
            [future_total],
            [regression_prediction],
            marker="D",
            s=70,
            label="Regression prediction"
        )
    else:
        plt.text(
            0.5, 0.08,
            "At least 2 attendance records are needed to fit Linear Regression",
            transform=plt.gca().transAxes,
            ha="center",
            fontsize=9
        )

    plt.scatter(
        [future_total],
        [projected_percentage],
        marker="*",
        s=180,
        label="Calculator projection"
    )

    plt.axhline(
        75,
        linestyle=":",
        linewidth=1.5,
        label="75% target"
    )
    plt.xlabel("Number of lectures")
    plt.ylabel("Attendance percentage")
    plt.title("Attendance Trend and Linear Regression Prediction")
    plt.xlim(left=1)
    plt.ylim(0, 105)
    plt.grid(True, alpha=0.3)
    plt.legend()
    plt.tight_layout()

    buffer = io.BytesIO()
    plt.savefig(buffer, format="png", dpi=120)
    plt.close()
    buffer.seek(0)

    return send_file(
        buffer,
        mimetype="image/png"
    )


# --------------------------------------------------
# TEACHER DASHBOARD
# --------------------------------------------------

@app.route("/api/teacher/dashboard", methods=["GET"])
@jwt_required()
def teacher_dashboard():
    error = require_teacher()
    if error:
        return error

    return jsonify({
        "students": User.query.filter_by(
            role="student"
        ).count(),
        "subjects": Subject.query.count(),
        "attendance_records": Attendance.query.count(),
        "lectures": LectureSession.query.count()
    })


# --------------------------------------------------
# TEACHER ATTENDANCE SUMMARY
# --------------------------------------------------

@app.route("/api/teacher/attendance-summary", methods=["GET"])
@jwt_required()
def teacher_attendance_summary():
    error = require_teacher()
    if error:
        return error

    subject_id = request.args.get("subject_id", type=int)
    lecture_id = request.args.get("lecture_id", type=int)

    students_list = User.query.filter_by(
        role="student"
    ).all()

    result = []

    for student in students_list:
        query = Attendance.query.filter_by(
            student_id=student.id
        )

        if subject_id:
            query = query.filter_by(
                subject_id=subject_id
            )

        if lecture_id:
            query = query.filter_by(
                lecture_id=lecture_id
            )

        rows = query.all()

        total = len(rows)

        present = sum(
            1 for row in rows
            if row.status == "present"
        )

        percentage = round(
            (present / total) * 100, 2
        ) if total else 0

        today_record = None

        if lecture_id:
            today_record = Attendance.query.filter_by(
                student_id=student.id,
                lecture_id=lecture_id
            ).first()

        result.append({
            "id": student.id,
            "name": student.name,
            "email": student.email,
            "present": present,
            "total": total,
            "percentage": percentage,
            "today_status": (
                today_record.status if today_record else None
            )
        })

    return jsonify(result)


# --------------------------------------------------
# LECTURE LIST FOR TEACHER
# --------------------------------------------------

@app.route("/api/lectures", methods=["GET"])
@jwt_required()
def list_lectures():
    error = require_teacher()
    if error:
        return error

    subject_id = request.args.get("subject_id", type=int)

    query = LectureSession.query

    if subject_id:
        query = query.filter_by(
            subject_id=subject_id
        )

    lectures = query.order_by(
        LectureSession.lecture_date.desc(),
        LectureSession.lecture_number.desc()
    ).all()

    return jsonify([
        {
            "id": lecture.id,
            "subject_id": lecture.subject_id,
            "date": str(lecture.lecture_date),
            "lecture_number": lecture.lecture_number,
            "method": lecture.attendance_method,
            "active": lecture.ended_at is None
        }
        for lecture in lectures
    ])


# --------------------------------------------------
# INITIAL DATABASE SETUP
# --------------------------------------------------

def seed():
    teacher = User.query.filter_by(
        email="teacher@example.com"
    ).first()

    if not teacher:
        teacher = User(
            name="Demo Teacher",
            email="teacher@example.com",
            password=generate_password_hash("teacher123"),
            role="teacher"
        )
        db.session.add(teacher)

    student = User.query.filter_by(
        email="student@example.com"
    ).first()

    if not student:
        student = User(
            name="Demo Student",
            email="student@example.com",
            password=generate_password_hash("student123"),
            role="student"
        )
        db.session.add(student)

    initial_subjects = [
        ("Programming in Java", "PAUJ"),
        ("Database Management System", "DBMS"),
        ("Artificial Intelligence and Machine Learning", "AIML"),
        ("Object Oriented Programming", "OOPS")
    ]

    for name, code in initial_subjects:
        if not Subject.query.filter_by(code=code).first():
            db.session.add(
                Subject(name=name, code=code)
            )

    db.session.commit()

    student = User.query.filter_by(
        email="student@example.com"
    ).first()

    for subject in Subject.query.all():
        if not Enrollment.query.filter_by(
            student_id=student.id,
            subject_id=subject.id
        ).first():
            db.session.add(Enrollment(
                student_id=student.id,
                subject_id=subject.id
            ))

    db.session.commit()


with app.app_context():
    db.create_all()


# --------------------------------------------------
# START APPLICATION
# --------------------------------------------------

if __name__ == "__main__":
    app.run(
        host="0.0.0.0",
        port=5000,
        debug=True
    )
