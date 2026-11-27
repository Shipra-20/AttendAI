from flask import Flask, render_template, request, redirect, url_for, session, flash, jsonify
from functools import wraps

app = Flask(__name__)
app.secret_key = "change-this-secret-key-before-deployment"

# Demo-only accounts. Replace with MySQL users + password hashing before real deployment.
USERS = {
    "student@demo.com": {"password": "student123", "role": "student", "name": "Aarav Sharma", "roll": "24CSE1021"},
    "teacher@demo.com": {"password": "teacher123", "role": "teacher", "name": "Dr. Meera Kapoor", "subject": "Machine Learning"}
}

def login_required(role=None):
    def decorator(view):
        @wraps(view)
        def wrapped(*args, **kwargs):
            if "user" not in session:
                return redirect(url_for("login"))
            if role and session["user"]["role"] != role:
                return redirect(url_for("dashboard"))
            return view(*args, **kwargs)
        return wrapped
    return decorator

@app.route("/", methods=["GET"])
def home():
    return redirect(url_for("login"))

@app.route("/login", methods=["GET", "POST"])
def login():
    if request.method == "POST":
        email = request.form.get("email", "").strip().lower()
        password = request.form.get("password", "")
        user = USERS.get(email)
        if user and user["password"] == password:
            session["user"] = {k: v for k, v in user.items() if k != "password"}
            session["user"]["email"] = email
            return redirect(url_for("dashboard"))
        flash("Email or password is incorrect. Try one of the demo accounts.", "error")
    return render_template("login.html")

@app.route("/dashboard")
@login_required()
def dashboard():
    if session["user"]["role"] == "teacher":
        return redirect(url_for("teacher_dashboard"))
    return redirect(url_for("student_dashboard"))

@app.route("/student")
@login_required("student")
def student_dashboard():
    return render_template("student_dashboard.html", user=session["user"])

@app.route("/teacher")
@login_required("teacher")
def teacher_dashboard():
    return render_template("teacher_dashboard.html", user=session["user"])

@app.route("/logout")
def logout():
    session.clear()
    return redirect(url_for("login"))

@app.route("/api/attendance/mark", methods=["POST"])
@login_required("teacher")
def mark_attendance():
    # Demo endpoint: replace this response with a MySQL INSERT in your database layer.
    data = request.get_json(silent=True) or {}
    if not data.get("student_id") or data.get("status") not in ("Present", "Absent"):
        return jsonify({"ok": False, "message": "Student ID and valid status are required."}), 400
    return jsonify({"ok": True, "message": f'{data["status"]} recorded for {data["student_id"]} (demo only).'})

if __name__ == "__main__":
    app.run(debug=True)
