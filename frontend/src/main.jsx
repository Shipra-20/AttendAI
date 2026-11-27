
import React, { useEffect, useMemo, useState } from "react";
import { createRoot } from "react-dom/client";
import "./style.css";

const API = "http://localhost:5000/api";

async function api(endpoint, options = {}) {
  const token = localStorage.getItem("token");

  const headers = {
    ...(options.body ? { "Content-Type": "application/json" } : {}),
    ...(token ? { Authorization: `Bearer ${token}` } : {}),
    ...options.headers,
  };

  let response;

  try {
    response = await fetch(`${API}${endpoint}`, {
      ...options,
      headers,
    });
  } catch {
    throw new Error("Cannot connect to backend. Check Flask on port 5000.");
  }

  const responseText = await response.text();
  let data = null;

  try {
    data = responseText ? JSON.parse(responseText) : null;
  } catch {
    data = null;
  }

  if (!response.ok) {
    throw new Error(
      data?.message ||
      data?.error ||
      responseText ||
      `Server error: ${response.status}`
    );
  }

  return data;
}

function todayLocal() {
  const now = new Date();
  const offset = now.getTimezoneOffset();
  return new Date(now.getTime() - offset * 120000)
    .toISOString()
    .slice(0, 10);
}

// MAIN APP
function App() {
  const [user, setUser] = useState(() => {
    try {
      const token = localStorage.getItem("token");
      const savedUser = localStorage.getItem("user");

      if (!token || !savedUser) return null;
      return JSON.parse(savedUser);
    } catch {
      localStorage.removeItem("token");
      localStorage.removeItem("user");
      return null;
    }
  });

  function handleLogin(data) {
    localStorage.setItem("token", data.token);
    localStorage.setItem("user", JSON.stringify(data.user));
    setUser(data.user);
  }

  function logout() {
    localStorage.removeItem("token");
    localStorage.removeItem("user");
    setUser(null);
  }

  if (!user) return <Login onLogin={handleLogin} />;

  return (
    <>
      <Header user={user} onLogout={logout} />
      {user.role === "admin" ? (
        <Admin />
      ) : user.role === "teacher" ? (
        <Teacher />
      ) : (
        <Student user={user} />
      )}
    </>
  );
}

// HEADER
function Header({ user, onLogout }) {
  return (
    <header className="header">
      <div className="header-inner">
        <div className="brand">
          <div className="brand-logo">A</div>
          <div>
            <h2>AttendAI</h2>
            <span>Student Attendance System</span>
          </div>
        </div>

        <div className="header-user">
          <div className="user-info">
            <strong>{user.name}</strong>
            <span>{user.role}</span>
          </div>
          <button className="logout-btn" onClick={onLogout}>
            Logout
          </button>
        </div>
      </div>
    </header>
  );
}

// LOGIN AND REGISTER
function Login({ onLogin }) {
  const [isRegister, setIsRegister] = useState(false);
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [role, setRole] = useState("student");
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  async function handleSubmit(event) {
    event.preventDefault();
    setError("");
    setSuccess("");
    setLoading(true);

    try {
      if (isRegister) {
        await api("/auth/register", {
          method: "POST",
          body: JSON.stringify({ name, email, password, role }),
        });

        setSuccess("Registration successful. Please log in.");
        setIsRegister(false);
        setName("");
        setPassword("");
        setRole("student");
        setShowPassword(false);
      } else {
        const data = await api("/auth/login", {
          method: "POST",
          body: JSON.stringify({ email, password }),
        });

        onLogin(data);
      }
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="auth-page">
      <div className="auth-card">
        <div className="auth-logo">A</div>
        <h1>AttendAI</h1>
        <p className="auth-subtitle">
          Smart Student Attendance Prediction System
        </p>

        <div className="auth-tabs">
          <button
            type="button"
            className={!isRegister ? "active" : ""}
            onClick={() => {
              setIsRegister(false);
              setError("");
              setSuccess("");
              setShowPassword(false);
            }}
          >
            Login
          </button>

          <button
            type="button"
            className={isRegister ? "active" : ""}
            onClick={() => {
              setIsRegister(true);
              setError("");
              setSuccess("");
              setShowPassword(false);
            }}
          >
            Register
          </button>
        </div>

        <form onSubmit={handleSubmit}>
          {isRegister && (
            <>
              <div className="form-group">
                <label>Full name</label>
                <input
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="Enter your name"
                  required
                />
              </div>

              <div className="form-group">
                <label>Register as</label>
                <select
                  value={role}
                  onChange={(e) => setRole(e.target.value)}
                  required
                >
                  <option value="student">Student</option>
                  <option value="teacher">Teacher</option>
                </select>
              </div>
            </>
          )}

          <div className="form-group">
            <label>Email address</label>
            <input
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="Enter your email"
              required
            />
          </div>

          <div className="form-group">
            <label>Password</label>
            <div style={{ position: "relative", width: "100%" }}>
              <input
                type={showPassword ? "text" : "password"}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Enter your password"
                required
                style={{ width: "100%", paddingRight: "48px", boxSizing: "border-box" }}
              />
              <button
                type="button"
                onClick={() => setShowPassword((current) => !current)}
                aria-label={showPassword ? "Hide password" : "Show password"}
                title={showPassword ? "Hide password" : "Show password"}
                style={{
                  position: "absolute",
                  right: "10px",
                  top: "50%",
                  transform: "translateY(-50%)",
                  border: "none",
                  background: "transparent",
                  cursor: "pointer",
                  padding: "5px",
                  fontSize: "18px",
                  lineHeight: 1,
                }}
              >
                {showPassword ? "🙈" : "👁️"}
              </button>
            </div>
          </div>

          {error && <div className="message error">{error}</div>}
          {success && <div className="message success">{success}</div>}

          <button className="primary-btn full-btn" disabled={loading}>
            {loading
              ? "Please wait..."
              : isRegister
                ? "Create Account"
                : "Login"}
          </button>
        </form>

        <p className="auth-footer">
          Attendance tracking and prediction made simple.
        </p>
      </div>
    </div>
  );
}

// STUDENT DASHBOARD
function Student({ user }) {
  const [activePage, setActivePage] = useState("current");
  const [summary, setSummary] = useState([]);
  const [selected, setSelected] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [history, setHistory] = useState([]);
  const [historyLoading, setHistoryLoading] = useState(false);
  const [regressionGraphUrl, setRegressionGraphUrl] = useState("");
  const [regressionGraphLoading, setRegressionGraphLoading] = useState(false);
  const [regressionGraphError, setRegressionGraphError] = useState("");

  const [lecturesToAttend, setLecturesToAttend] = useState("0");
  const [lecturesToMiss, setLecturesToMiss] = useState("0");

  // OTP attendance form
  const [otpSubject, setOtpSubject] = useState("");
  const [lectureId, setLectureId] = useState("");
  const [otp, setOtp] = useState("");
  const [otpLoading, setOtpLoading] = useState(false);
  const [otpMessage, setOtpMessage] = useState("");
  const [otpError, setOtpError] = useState("");

  async function loadDashboard() {
    setLoading(true);
    setError("");

    try {
      const data = await api("/student/summary");

      const list = Array.isArray(data)
        ? data
        : data?.subjects || data?.summary || [];

      setSummary(list);

      if (list.length > 0) {
        setSelected((current) => {
          const exists = list.some(
            (item) => String(item.subject_id) === String(current)
          );

          return exists ? current : String(list[0].subject_id);
        });

        setOtpSubject((current) => {
          const exists = list.some(
            (item) => String(item.subject_id) === String(current)
          );

          return exists ? current : String(list[0].subject_id);
        });
      } else {
        setSelected("");
        setOtpSubject("");
      }
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }

  async function loadHistory(subjectId) {
    if (!subjectId) {
      setHistory([]);
      return;
    }

    setHistoryLoading(true);

    try {
      const data = await api(
        `/student/attendance?subject_id=${encodeURIComponent(subjectId)}`
      );

      setHistory(Array.isArray(data) ? data : []);
    } catch (err) {
      setHistory([]);
      setError(err.message);
    } finally {
      setHistoryLoading(false);
    }
  }

  useEffect(() => {
    loadDashboard();
  }, []);

  useEffect(() => {
    loadHistory(selected);
  }, [selected]);

  const selectedSummary = useMemo(
    () =>
      summary.find(
        (item) => String(item.subject_id) === String(selected)
      ),
    [summary, selected]
  );

  const currentTotal = Number(selectedSummary?.total || 0);
  const currentPresent = Number(selectedSummary?.present || 0);
  const currentAbsent = currentTotal - currentPresent;

  const currentPercentage =
    currentTotal > 0
      ? (currentPresent / currentTotal) * 100
      : 0;

  const attendValue = Number(lecturesToAttend);
  const missValue = Number(lecturesToMiss);

  const validFutureInputs =
    Number.isInteger(attendValue) &&
    Number.isInteger(missValue) &&
    attendValue >= 0 &&
    missValue >= 0;

  // Load the Matplotlib Linear Regression graph for the calculator inputs.
  useEffect(() => {
    if (!selected || !validFutureInputs) {
      setRegressionGraphUrl((current) => {
        if (current) URL.revokeObjectURL(current);
        return "";
      });
      setRegressionGraphError("");
      return;
    }

    let cancelled = false;
    let nextObjectUrl = "";

    async function loadRegressionGraph() {
      setRegressionGraphLoading(true);
      setRegressionGraphError("");

      try {
        const token = localStorage.getItem("token");
        const params = new URLSearchParams({
          subject_id: selected,
          lectures_to_attend: String(attendValue),
          lectures_to_miss: String(missValue),
        });

        const response = await fetch(
          `${API}/student/regression-plot?${params.toString()}`,
          {
            headers: token
              ? { Authorization: `Bearer ${token}` }
              : {},
          }
        );

        if (!response.ok) {
          let message = "Unable to load the regression graph.";
          try {
            const data = await response.json();
            message = data?.message || message;
          } catch {
            // Keep the default message for non-JSON responses.
          }
          throw new Error(message);
        }

        const imageBlob = await response.blob();
        nextObjectUrl = URL.createObjectURL(imageBlob);

        if (!cancelled) {
          setRegressionGraphUrl((current) => {
            if (current) URL.revokeObjectURL(current);
            return nextObjectUrl;
          });
        } else {
          URL.revokeObjectURL(nextObjectUrl);
        }
      } catch (err) {
        if (!cancelled) {
          setRegressionGraphUrl((current) => {
            if (current) URL.revokeObjectURL(current);
            return "";
          });
          setRegressionGraphError(err.message);
        }
      } finally {
        if (!cancelled) setRegressionGraphLoading(false);
      }
    }

    loadRegressionGraph();

    return () => {
      cancelled = true;
      if (nextObjectUrl) URL.revokeObjectURL(nextObjectUrl);
    };
  }, [selected, attendValue, missValue, validFutureInputs]);

  const futureTotal = currentTotal + attendValue + missValue;
  const futurePresent = currentPresent + attendValue;
  const futureMissed = futureTotal - futurePresent;

  const projectedPercentage =
    futureTotal > 0 && validFutureInputs
      ? (futurePresent / futureTotal) * 100
      : 0;

  function resetCalculator() {
    setLecturesToAttend("0");
    setLecturesToMiss("0");
  }

  async function submitOtp(event) {
    event.preventDefault();
    setOtpError("");
    setOtpMessage("");

    if (!otpSubject || !lectureId || !otp.trim()) {
      setOtpError("Enter the subject, lecture ID and OTP.");
      return;
    }

    setOtpLoading(true);

    try {
      const result = await api("/otp/verify", {
        method: "POST",
        body: JSON.stringify({
          subject_id: Number(otpSubject),
          lecture_id: Number(lectureId),
          otp: otp.trim(),
        }),
      });

      setOtpMessage(
        result?.message || "Attendance marked successfully."
      );

      setOtp("");
      await loadDashboard();
    } catch (err) {
      setOtpError(err.message);
    } finally {
      setOtpLoading(false);
    }
  }

  if (loading) {
    return (
      <main className="page">
        <div className="loading">Loading your dashboard...</div>
      </main>
    );
  }

  return (
    <main className="page">
      <div className="welcome-section">
        <div>
          <p className="eyebrow">STUDENT DASHBOARD</p>
          <h1>Welcome, {user.name}</h1>
          <p className="muted">
            Track your attendance and plan your upcoming lectures.
          </p>
        </div>

        <button className="secondary-btn" onClick={loadDashboard}>
          Refresh Data
        </button>
      </div>

      {error && <div className="message error">{error}</div>}

      <div className="student-dashboard-layout">
        <aside className="student-sidebar">
          <p className="student-sidebar-label">MENU</p>
          <button
            className={`student-nav-item ${activePage === "current" ? "active" : ""}`}
            onClick={() => setActivePage("current")}
          >
            <span className="student-nav-icon">▦</span>
            <span>Current Data</span>
          </button>
          <button
            className={`student-nav-item ${activePage === "calculator" ? "active" : ""}`}
            onClick={() => setActivePage("calculator")}
          >
            <span className="student-nav-icon">⌁</span>
            <span>Future Calculator</span>
          </button>
          <button
            className={`student-nav-item ${activePage === "history" ? "active" : ""}`}
            onClick={() => setActivePage("history")}
          >
            <span className="student-nav-icon">▤</span>
            <span>Attendance History</span>
          </button>
        </aside>

        <div className="student-dashboard-content">
          {activePage === "current" && <>
      {/* STUDENT OTP ATTENDANCE */}
      <section className="section card otp-card">
        <div className="section-heading">
          <div>
            <h2>Mark Attendance Using OTP</h2>
            <p className="muted">
              Ask your teacher for the active lecture ID and OTP.
            </p>
          </div>

          <span className="otp-tag">OTP Attendance</span>
        </div>

        <form onSubmit={submitOtp}>
          <div className="otp-form-grid">
            <div className="form-group">
              <label>Select Subject</label>

              <select
                value={otpSubject}
                onChange={(e) => setOtpSubject(e.target.value)}
                required
              >
                <option value="">Select subject</option>

                {summary.map((item) => (
                  <option
                    key={item.subject_id}
                    value={item.subject_id}
                  >
                    {item.code} - {item.subject}
                  </option>
                ))}
              </select>
            </div>

            <div className="form-group">
              <label>Lecture ID</label>

              <input
                type="number"
                min="1"
                value={lectureId}
                onChange={(e) => setLectureId(e.target.value)}
                placeholder="Enter lecture ID"
                required
              />
            </div>

            <div className="form-group">
              <label>6-digit OTP</label>

              <input
                type="text"
                inputMode="numeric"
                maxLength="6"
                value={otp}
                onChange={(e) =>
                  setOtp(
                    e.target.value.replace(/\D/g, "").slice(0, 6)
                  )
                }
                placeholder="Enter OTP"
                required
              />
            </div>
          </div>

          {otpError && (
            <div className="message error">{otpError}</div>
          )}

          {otpMessage && (
            <div className="message success">{otpMessage}</div>
          )}

          <button
            className="primary-btn"
            type="submit"
            disabled={otpLoading}
          >
            {otpLoading
              ? "Verifying..."
              : "Verify OTP & Mark Attendance"}
          </button>
        </form>
      </section>

      {/* SUBJECT-WISE SUMMARY */}
      <section className="section card">
        <div className="section-heading">
          <div>
            <h2>Subject-wise Attendance</h2>
            <p className="muted">
              View attendance percentage and risk level for each subject.
            </p>
          </div>
        </div>

        {summary.length === 0 ? (
          <div className="empty-state">
            No attendance summary available.
          </div>
        ) : (
          <div className="table-wrapper">
            <table>
              <thead>
                <tr>
                  <th>Subject</th>
                  <th>Total Lectures</th>
                  <th>Present</th>
                  <th>Absent</th>
                  <th>Percentage</th>
                  <th>Status</th>
                </tr>
              </thead>

              <tbody>
                {summary.map((item) => {
                  const total = Number(item.total || 0);
                  const present = Number(item.present || 0);
                  const absent = Math.max(0, total - present);

                  const percentage =
                    total > 0
                      ? (present / total) * 100
                      : 0;

                  return (
                    <tr key={item.subject_id}>
                      <td>
                        <strong>{item.code}</strong>
                        <br />
                        {item.subject}
                      </td>

                      <td>{total}</td>
                      <td>{present}</td>
                      <td>{absent}</td>
                      <td>
                        <strong>{percentage.toFixed(2)}%</strong>
                      </td>

                      <td>
                        <span
                          className={`status-pill ${
                            percentage >= 80 && total > 0
                              ? "status-good"
                              : "status-low"
                          }`}
                        >
                          {total === 0
                            ? "No records"
                            : percentage >= 80
                              ? "Can Miss"
                              : percentage >= 75
                                ? "Safe"
                                : "At Risk"}
                        </span>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {/* SUBJECT-WISE GRAPH */}
      <section className="section card">
        <div className="section-heading">
          <div>
            <h2>Subject-wise Attendance Comparison</h2>
            <p className="muted">
              Compare attendance percentage across all subjects.
            </p>
          </div>
        </div>

        {summary.length === 0 ? (
          <div className="empty-state">
            No subjects or attendance records found.
          </div>
        ) : (
          <div className="attendance-chart">
            <div className="chart-y-axis">
              {[100, 75, 50, 25, 0].map((value) => (
                <span key={value}>{value}%</span>
              ))}
            </div>

            <div className="chart-main">
              <div className="chart-grid">
                {[100, 75, 50, 25, 0].map((value) => (
                  <div
                    className="chart-grid-line"
                    key={value}
                    style={{ bottom: `${value}%` }}
                  />
                ))}
              </div>

              <div className="chart-bars">
                {summary.map((item) => {
                  const total = Number(item.total || 0);
                  const present = Number(item.present || 0);

                  const percentage =
                    total > 0
                      ? (present / total) * 100
                      : 0;

                  return (
                    <div
                      className="chart-column"
                      key={item.subject_id}
                    >
                      <strong className="chart-value">
                        {percentage.toFixed(1)}%
                      </strong>

                      <div className="chart-bar-area">
                        <div
                          className={`chart-bar ${
                            percentage >= 75
                              ? "chart-bar-good"
                              : "chart-bar-low"
                          }`}
                          style={{ height: `${percentage}%` }}
                          title={`${item.subject}: ${percentage.toFixed(2)}%`}
                        />
                      </div>

                      <strong className="chart-subject-code">
                        {item.code}
                      </strong>

                      <span className="chart-subject-name">
                        {item.subject}
                      </span>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        )}

        <div className="legend">
          <span>
            <i className="legend-dot green-dot" /> 75% or above
          </span>

          <span>
            <i className="legend-dot red-dot" /> Below 75%
          </span>
        </div>
      </section>

          </>}

          {activePage === "calculator" && <>
      {/* FUTURE ATTENDANCE CALCULATOR */}
      <section className="section card">
        <div className="section-heading">
          <div>
            <h2>Future Attendance Calculator</h2>
            <p className="muted">
              Calculate your future attendance for a selected subject.
            </p>
          </div>
        </div>

        {summary.length === 0 ? (
          <div className="empty-state">No subjects found.</div>
        ) : (
          <>
            <div className="form-group">
              <label>Select Subject</label>

              <select
                value={selected}
                onChange={(e) => {
                  setSelected(e.target.value);
                  resetCalculator();
                }}
              >
                <option value="">Select a subject</option>

                {summary.map((item) => (
                  <option
                    key={item.subject_id}
                    value={item.subject_id}
                  >
                    {item.code} - {item.subject}
                  </option>
                ))}
              </select>
            </div>

            {!selectedSummary ? (
              <div className="empty-state">
                Please select a subject.
              </div>
            ) : (
              <>
                <div className="calculator-subject">
                  Selected subject:{" "}
                  <strong>
                    {selectedSummary.code} - {selectedSummary.subject}
                  </strong>
                </div>

                <div className="projection-stats">
                  <div>
                    <span>Current total lectures</span>
                    <strong>{currentTotal}</strong>
                  </div>

                  <div>
                    <span>Present lectures</span>
                    <strong>{currentPresent}</strong>
                  </div>

                  <div>
                    <span>Absent lectures</span>
                    <strong>{currentAbsent}</strong>
                  </div>

                  <div>
                    <span>Current attendance</span>
                    <strong>{currentPercentage.toFixed(2)}%</strong>
                  </div>
                </div>

                <div className="calculator-inputs">
                  <div className="form-group">
                    <label>
                      Number of lectures you will attend
                    </label>

                    <input
                      type="number"
                      min="0"
                      step="1"
                      value={lecturesToAttend}
                      onChange={(e) =>
                        setLecturesToAttend(e.target.value)
                      }
                    />
                  </div>

                  <div className="form-group">
                    <label>
                      Number of lectures you will miss
                    </label>

                    <input
                      type="number"
                      min="0"
                      step="1"
                      value={lecturesToMiss}
                      onChange={(e) =>
                        setLecturesToMiss(e.target.value)
                      }
                    />
                  </div>
                </div>

                {!validFutureInputs && (
                  <div className="message error">
                    Enter valid non-negative whole numbers.
                  </div>
                )}

                <div className="calculator-actions">
                  <button
                    className="secondary-btn"
                    onClick={resetCalculator}
                  >
                    Reset
                  </button>
                </div>

                {validFutureInputs && (
                  <div className="projection-result">
                    <div className="projection-top">
                      <div>
                        <span className="muted">
                          Projected attendance
                        </span>

                        <h2>
                          {projectedPercentage.toFixed(2)}%
                        </h2>
                      </div>

                      <span
                        className={`status-pill ${
                          projectedPercentage >= 75
                            ? "status-good"
                            : "status-low"
                        }`}
                      >
                        {projectedPercentage >= 75
                          ? "75% target achieved"
                          : "Below 75% target"}
                      </span>
                    </div>

                    <div className="projection-stats">
                      <div>
                        <span>Projected total</span>
                        <strong>{futureTotal}</strong>
                      </div>

                      <div>
                        <span>Projected present</span>
                        <strong>{futurePresent}</strong>
                      </div>

                      <div>
                        <span>Projected absent</span>
                        <strong>{futureMissed}</strong>
                      </div>

                      <div>
                        <span>Current attendance</span>
                        <strong>{currentPercentage.toFixed(2)}%</strong>
                      </div>
                    </div>

                    <div className="regression-graph-section">
                      <h3>Linear Regression Graph</h3>
                      <p className="muted small-note">
                        Actual attendance trend, Linear Regression trend line,
                        and the calculator's projected attendance are shown below.
                        The graph updates when you change the number of lectures.
                      </p>

                      {regressionGraphLoading && (
                        <div className="loading">Updating regression graph...</div>
                      )}

                      {regressionGraphError && (
                        <div className="message error">
                          {regressionGraphError}
                        </div>
                      )}

                      {regressionGraphUrl && (
                        <img
                          src={regressionGraphUrl}
                          alt="Linear Regression attendance graph"
                          style={{
                            display: "block",
                            width: "100%",
                            maxWidth: "900px",
                            height: "auto",
                            margin: "16px auto 0",
                            borderRadius: "10px",
                          }}
                        />
                      )}
                    </div>

                    <p className="muted small-note">
                      The percentage above is the exact mathematical projection.
                      The graph also displays the Linear Regression trend and its
                      predicted value. Neither changes actual attendance records.
                    </p>
                  </div>
                )}
              </>
            )}
          </>
        )}
      </section>

          </>}

          {activePage === "history" && <>
      {/* ATTENDANCE HISTORY */}
      <section className="section card">
        <div className="section-heading">
          <div>
            <h2>Attendance History</h2>
            <p className="muted">
              Lecture-wise attendance records for the selected subject.
            </p>
          </div>
        </div>

        <div className="form-group">
          <label>Select Subject</label>

          <select
            value={selected}
            onChange={(e) => setSelected(e.target.value)}
          >
            {summary.map((item) => (
              <option
                key={item.subject_id}
                value={item.subject_id}
              >
                {item.code} - {item.subject}
              </option>
            ))}
          </select>
        </div>

        {historyLoading ? (
          <div className="loading">Loading history...</div>
        ) : history.length === 0 ? (
          <div className="empty-state">
            No attendance history found.
          </div>
        ) : (
          <div className="table-wrapper">
            <table>
              <thead>
                <tr>
                  <th>Date</th>
                  <th>Status</th>
                </tr>
              </thead>

              <tbody>
                {history.map((record, index) => (
                  <tr key={record.id || index}>
                    <td>
                      {record.date || record.attendance_date || "-"}
                    </td>

                    <td>
                      <span
                        className={`status-pill ${
                          String(record.status).toLowerCase() === "present"
                            ? "status-good"
                            : "status-low"
                        }`}
                      >
                        {record.status}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
          </>}
        </div>
      </div>
    </main>
  );
}

// STAT CARD
function StatCard({ title, value, subtitle, color }) {
  return (
    <div className={`stat-card stat-${color}`}>
      <span className="stat-title">{title}</span>
      <strong className="stat-value">{value}</strong>

      {subtitle && (
        <span className="stat-subtitle">{subtitle}</span>
      )}
    </div>
  );
}

// TEACHER DASHBOARD
function Teacher() {
  const [students, setStudents] = useState([]);
  const [subjects, setSubjects] = useState([]);
  const [selectedSubject, setSelectedSubject] = useState("");
  const [subjectAttendanceSummary, setSubjectAttendanceSummary] = useState([]);
  const [attendanceDate, setAttendanceDate] = useState(todayLocal());
  const [attendanceRecords, setAttendanceRecords] = useState({});


  const [manualLectureId, setManualLectureId] = useState("");
  const [otpLecture, setOtpLecture] = useState(null);
  const [otpRemaining, setOtpRemaining] = useState(0);
  const [otpValue, setOtpValue] = useState("");

  // Live OTP attendance data
  const [otpAttendance, setOtpAttendance] = useState([]);

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");

  async function loadData() {
    setLoading(true);
    setError("");

    try {
      const [studentData, subjectData] = await Promise.all([
        api("/students"),
        api("/subjects"),
      ]);

      const studentList = Array.isArray(studentData)
        ? studentData
        : [];

      const subjectList = Array.isArray(subjectData)
        ? subjectData
        : [];

      setStudents(studentList);
      setSubjects(subjectList);

      setSelectedSubject((current) => {
        const exists = subjectList.some(
          (subject) => String(subject.id) === String(current)
        );

        return exists
          ? current
          : subjectList.length > 0
            ? String(subjectList[0].id)
            : "";
      });
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }

  // Fetch live attendance for the active OTP lecture
  async function loadOtpAttendance(
    currentLectureId = otpLecture?.lecture_id,
    currentSubjectId = selectedSubject
  ) {
    if (!currentLectureId || !currentSubjectId) return;

    try {
      const data = await api(
        `/teacher/attendance-summary?subject_id=${encodeURIComponent(
          currentSubjectId
        )}&lecture_id=${encodeURIComponent(currentLectureId)}`
      );

      setOtpAttendance(Array.isArray(data) ? data : []);
    } catch (err) {
      setError(err.message);
    }
  }

  useEffect(() => {
    loadData();
  }, []);

  // Load attendance percentages for the selected subject
  useEffect(() => {
    let active = true;

    async function loadSubjectAttendanceSummary() {
      setSubjectAttendanceSummary([]);

      if (!selectedSubject) {
        return;
      }

      try {
        const data = await api(
          `/teacher/attendance-summary?subject_id=${encodeURIComponent(selectedSubject)}`
        );

        if (active) {
          setSubjectAttendanceSummary(Array.isArray(data) ? data : []);
        }
      } catch (err) {
        if (active) {
          setSubjectAttendanceSummary([]);
          setError(err.message);
        }
      }
    }

    loadSubjectAttendanceSummary();

    return () => {
      active = false;
    };
  }, [selectedSubject]);

  // Countdown display for OTP refresh window
  useEffect(() => {
    if (!otpLecture || otpRemaining <= 0) return;

    const timer = setInterval(() => {
      setOtpRemaining((current) =>
        Math.max(0, current - 1)
      );
    }, 1000);

    return () => clearInterval(timer);
  }, [otpLecture, otpRemaining]);

  // Automatically refresh live attendance every 3 seconds
  useEffect(() => {
    if (!otpLecture?.lecture_id) {
      setOtpAttendance([]);
      return;
    }

    loadOtpAttendance(
      otpLecture.lecture_id,
      selectedSubject
    );

    const interval = setInterval(() => {
      loadOtpAttendance(
        otpLecture.lecture_id,
        selectedSubject
      );
    }, 3000);

    return () => clearInterval(interval);
  }, [otpLecture?.lecture_id, selectedSubject]);

  // Create a separate manual lecture before saving attendance
  async function createManualLecture() {
    setError("");
    setMessage("");

    if (!selectedSubject) {
      setError("Please select a subject.");
      return;
    }

    setSaving(true);

    try {
      const data = await api("/lectures", {
        method: "POST",
        body: JSON.stringify({
          subject_id: Number(selectedSubject),
          date: attendanceDate,
        }),
      });

      const id = data.lecture_id || data.id;

      if (!id) {
        throw new Error(
          "Lecture was created but no lecture ID was returned."
        );
      }

      setManualLectureId(String(id));
      setAttendanceRecords({});

      setMessage(`Manual lecture created. Lecture ID: ${id}`);
    } catch (err) {
      setError(err.message);
    } finally {
      setSaving(false);
    }
  }

  async function saveAttendance() {
    if (!selectedSubject) {
      setError("Please select a subject.");
      return;
    }

    if (!manualLectureId) {
      setError("First click Create Manual Lecture.");
      return;
    }

    setSaving(true);
    setError("");
    setMessage("");

    try {
      const records = students.map((student) => ({
        student_id: student.id,
        status: attendanceRecords[student.id] || "absent",
      }));

      await api("/attendance/bulk", {
        method: "POST",
        body: JSON.stringify({
          subject_id: Number(selectedSubject),
          lecture_id: Number(manualLectureId),
          date: attendanceDate,
          records,
        }),
      });

      setMessage("Manual attendance saved successfully.");
    } catch (err) {
      setError(err.message);
    } finally {
      setSaving(false);
    }
  }

  // Start an OTP lecture
  async function startOtpLecture() {
    if (!selectedSubject) {
      setError("Please select a subject.");
      return;
    }

    setError("");
    setMessage("");
    setSaving(true);

    try {
      const data = await api("/otp/start", {
        method: "POST",
        body: JSON.stringify({
          subject_id: Number(selectedSubject),
          date: attendanceDate,
        }),
      });

      setOtpLecture({
        lecture_id: data.lecture_id,
        lecture_number: data.lecture_number,
      });

      setOtpValue(data.otp || "");
      setOtpRemaining(Number(data.remaining_seconds || 120));
      setOtpAttendance([]);

      setMessage(
        `OTP lecture started. Lecture ID: ${data.lecture_id}`
      );
    } catch (err) {
      setError(err.message);
    } finally {
      setSaving(false);
    }
  }

  // Refresh current OTP
  async function refreshOtp() {
    if (!otpLecture?.lecture_id) return;

    setError("");

    try {
      const data = await api(
        `/otp/current?lecture_id=${encodeURIComponent(
          otpLecture.lecture_id
        )}`
      );

      setOtpValue(data.otp || "");
      setOtpRemaining(Number(data.remaining_seconds || 120));
    } catch (err) {
      setError(err.message);
    }
  }

  // Stop the OTP lecture
  async function stopOtpLecture() {
    if (!otpLecture?.lecture_id) return;

    setSaving(true);
    setError("");

    try {
      await api("/otp/stop", {
        method: "POST",
        body: JSON.stringify({
          lecture_id: Number(otpLecture.lecture_id),
        }),
      });

      setOtpLecture(null);
      setOtpValue("");
      setOtpRemaining(0);
      setOtpAttendance([]);

      setMessage("OTP lecture stopped successfully.");
    } catch (err) {
      setError(err.message);
    } finally {
      setSaving(false);
    }
  }

  if (loading) {
    return (
      <main className="page">
        <div className="loading">
          Loading teacher dashboard...
        </div>
      </main>
    );
  }

  // Filter live attendance records
  const presentStudents = otpAttendance.filter(
    (student) =>
      String(student.today_status).toLowerCase() === "present"
  );

  const notMarkedStudents = otpAttendance.filter(
    (student) =>
      String(student.today_status).toLowerCase() !== "present"
  );

  return (
    <main className="page">
      <div className="welcome-section">
        <div>
          <p className="eyebrow">TEACHER DASHBOARD</p>
          <h1>Manage Attendance</h1>
          <p className="muted">
            Manage subject attendance, manual lectures and OTP-based attendance.
          </p>
        </div>

        <button className="secondary-btn" onClick={loadData}>
          Refresh Data
        </button>
      </div>

      {error && <div className="message error">{error}</div>}
      {message && <div className="message success">{message}</div>}

      <div className="stats-grid">
        <StatCard
          title="Total Students"
          value={students.length}
          color="blue"
        />

        <StatCard
          title={`Students At Risk${subjects.find((subject) => String(subject.id) === String(selectedSubject)) ? ` - ${subjects.find((subject) => String(subject.id) === String(selectedSubject)).code}` : ""}`}
          value={subjectAttendanceSummary.filter(
            (student) => student.total > 0 && student.percentage < 75
          ).length}
          color="red"
        />
      </div>

      {/* SHARED SUBJECT AND DATE */}
      <section className="card section">
        <h2>Lecture Settings</h2>

        <p className="muted">
          Select the subject and date before creating a manual or OTP lecture.
        </p>

        <div className="attendance-controls">
          <div className="form-group">
            <label>Subject</label>

            <select
              value={selectedSubject}
              onChange={(e) => {
                setSelectedSubject(e.target.value);
                setManualLectureId("");
                setOtpLecture(null);
                setOtpValue("");
                setOtpRemaining(0);
                setOtpAttendance([]);
              }}
            >
              <option value="">Select subject</option>

              {subjects.map((subject) => (
                <option key={subject.id} value={subject.id}>
                  {subject.code} - {subject.name}
                </option>
              ))}
            </select>
          </div>

          <div className="form-group">
            <label>Lecture date</label>

            <input
              type="date"
              value={attendanceDate}
              onChange={(e) => {
                setAttendanceDate(e.target.value);
                setManualLectureId("");
                setOtpLecture(null);
                setOtpValue("");
                setOtpRemaining(0);
                setOtpAttendance([]);
              }}
            />
          </div>
        </div>
      </section>

      {/* MANUAL ATTENDANCE */}
      <section className="card section">
        <div className="section-heading">
          <div>
            <h2>Manual Attendance</h2>
            <p className="muted">
              Create a new lecture, mark each student present or absent, then save.
            </p>
          </div>
        </div>

        <button
          className="primary-btn"
          onClick={createManualLecture}
          disabled={saving || !selectedSubject}
        >
          {saving ? "Please wait..." : "Create Manual Lecture"}
        </button>

        {manualLectureId && (
          <div className="lecture-created">
            <strong>Manual Lecture ID: {manualLectureId}</strong>
            <span>Date: {attendanceDate}</span>
          </div>
        )}

        {students.length === 0 ? (
          <div className="empty-state">No students found.</div>
        ) : (
          <>
            <div className="table-wrapper">
              <table>
                <thead>
                  <tr>
                    <th>Student</th>
                    <th>Email</th>
                    <th>Attendance status</th>
                  </tr>
                </thead>

                <tbody>
                  {students.map((student) => (
                    <tr key={student.id}>
                      <td>{student.name}</td>
                      <td>{student.email}</td>

                      <td>
                        <select
                          value={
                            attendanceRecords[student.id] || "absent"
                          }
                          onChange={(e) =>
                            setAttendanceRecords((current) => ({
                              ...current,
                              [student.id]: e.target.value,
                            }))
                          }
                        >
                          <option value="present">Present</option>
                          <option value="absent">Absent</option>
                        </select>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <button
              className="primary-btn save-attendance-btn"
              onClick={saveAttendance}
              disabled={saving || !manualLectureId}
            >
              {saving ? "Saving..." : "Save Manual Attendance"}
            </button>
          </>
        )}
      </section>

      {/* OTP ATTENDANCE */}
      <section className="card section">
        <div className="section-heading">
          <div>
            <h2>OTP Attendance</h2>
            <p className="muted">
              Start an OTP lecture and share the lecture ID and current OTP with students.
            </p>
          </div>

          <span className="otp-tag">Time-based OTP</span>
        </div>

        {!otpLecture ? (
          <button
            className="primary-btn"
            onClick={startOtpLecture}
            disabled={saving || !selectedSubject}
          >
            {saving ? "Starting..." : "Start OTP Lecture"}
          </button>
        ) : (
          <div className="otp-live-panel">
            <div className="otp-live-header">
              <div>
                <span className="muted">Active OTP lecture</span>
                <h3>Lecture #{otpLecture.lecture_number}</h3>
              </div>

              <span className="status-pill status-good">
                Active
              </span>
            </div>

            <div className="otp-number">
              {otpValue || "------"}
            </div>

            <div className="otp-details">
              <div>
                <span>Lecture ID</span>
                <strong>{otpLecture.lecture_id}</strong>
              </div>

              <div>
                <span>OTP refreshes in</span>
                <strong>{otpRemaining} seconds</strong>
              </div>

              <div>
                <span>Date</span>
                <strong>{attendanceDate}</strong>
              </div>
            </div>

            <p className="muted small-note">
              Students must enter both this lecture ID and the displayed OTP.
              Refresh the OTP when its timer expires.
            </p>

            <div className="otp-actions">
              <button
                className="secondary-btn"
                onClick={refreshOtp}
              >
                Refresh OTP
              </button>

              <button
                className="danger-btn"
                onClick={stopOtpLecture}
                disabled={saving}
              >
                {saving ? "Stopping..." : "Stop OTP Lecture"}
              </button>
            </div>

            {/* LIVE STUDENT ATTENDANCE */}
            <div className="section live-attendance">
              <h3>Live Student Attendance</h3>

              <div className="stats-grid">
                <StatCard
                  title="Total Students"
                  value={otpAttendance.length}
                  color="blue"
                />

                <StatCard
                  title="Present"
                  value={presentStudents.length}
                  color="green"
                />

                <StatCard
                  title="Not Marked"
                  value={notMarkedStudents.length}
                  color="red"
                />
              </div>

              <h4>Students Present</h4>

              {presentStudents.length === 0 ? (
                <div className="empty-state">
                  No students have marked attendance yet.
                </div>
              ) : (
                <div className="table-wrapper">
                  <table>
                    <thead>
                      <tr>
                        <th>Student Name</th>
                        <th>Email</th>
                        <th>Status</th>
                      </tr>
                    </thead>

                    <tbody>
                      {presentStudents.map((student) => (
                        <tr key={student.id}>
                          <td>{student.name}</td>
                          <td>{student.email}</td>
                          <td>
                            <span className="status-pill status-good">
                              Present
                            </span>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}

              <p className="muted small-note">
                Attendance updates automatically every 3 seconds.
              </p>
            </div>
          </div>
        )}
      </section>
    </main>
  );
}


// ADMIN DASHBOARD
function Admin() {
  const [students, setStudents] = useState([]);
  const [subjects, setSubjects] = useState([]);
  const [studentName, setStudentName] = useState("");
  const [studentEmail, setStudentEmail] = useState("");
  const [studentPassword, setStudentPassword] = useState("");
  const [subjectName, setSubjectName] = useState("");
  const [subjectCode, setSubjectCode] = useState("");
  const [loading, setLoading] = useState(true);
  const [savingStudent, setSavingStudent] = useState(false);
  const [savingSubject, setSavingSubject] = useState(false);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");

  async function loadAdminData() {
    setLoading(true);
    setError("");
    try {
      const [studentData, subjectData] = await Promise.all([
        api("/students"),
        api("/subjects"),
      ]);
      setStudents(Array.isArray(studentData) ? studentData : []);
      setSubjects(Array.isArray(subjectData) ? subjectData : []);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadAdminData();
  }, []);

  async function addStudent(event) {
    event.preventDefault();
    setSavingStudent(true);
    setError("");
    setMessage("");
    try {
      await api("/students", {
        method: "POST",
        body: JSON.stringify({
          name: studentName.trim(),
          email: studentEmail.trim(),
          password: studentPassword,
        }),
      });
      setStudentName("");
      setStudentEmail("");
      setStudentPassword("");
      setMessage("Student added successfully.");
      await loadAdminData();
    } catch (err) {
      setError(err.message);
    } finally {
      setSavingStudent(false);
    }
  }

  async function addSubject(event) {
    event.preventDefault();
    setSavingSubject(true);
    setError("");
    setMessage("");
    try {
      await api("/subjects", {
        method: "POST",
        body: JSON.stringify({
          name: subjectName.trim(),
          code: subjectCode.trim().toUpperCase(),
        }),
      });
      setSubjectName("");
      setSubjectCode("");
      setMessage("Subject added successfully.");
      await loadAdminData();
    } catch (err) {
      setError(err.message);
    } finally {
      setSavingSubject(false);
    }
  }

  if (loading) {
    return (
      <main className="page">
        <div className="loading">Loading admin dashboard...</div>
      </main>
    );
  }

  return (
    <main className="page">
      <div className="welcome-section">
        <div>
          <p className="eyebrow">ADMIN DASHBOARD</p>
          <h1>Manage AttendAI</h1>
          <p className="muted">
            Add students and subjects and monitor the overall system.
          </p>
        </div>
        <button className="secondary-btn" onClick={loadAdminData}>
          Refresh Data
        </button>
      </div>

      {error && <div className="message error">{error}</div>}
      {message && <div className="message success">{message}</div>}

      <div className="stats-grid">
        <StatCard title="Total Students" value={students.length} color="blue" />
        <StatCard title="Total Subjects" value={subjects.length} color="green" />
      </div>

      <div className="teacher-grid">
        <section className="card">
          <h2>Add Student</h2>
          <form onSubmit={addStudent}>
            <div className="form-group">
              <label>Student name</label>
              <input value={studentName} onChange={(e) => setStudentName(e.target.value)} required />
            </div>
            <div className="form-group">
              <label>Email</label>
              <input type="email" value={studentEmail} onChange={(e) => setStudentEmail(e.target.value)} required />
            </div>
            <div className="form-group">
              <label>Password</label>
              <input type="password" minLength={6} value={studentPassword} onChange={(e) => setStudentPassword(e.target.value)} required />
            </div>
            <button className="primary-btn" disabled={savingStudent}>
              {savingStudent ? "Adding..." : "Add Student"}
            </button>
          </form>
        </section>

        <section className="card">
          <h2>Add Subject</h2>
          <form onSubmit={addSubject}>
            <div className="form-group">
              <label>Subject name</label>
              <input value={subjectName} onChange={(e) => setSubjectName(e.target.value)} required />
            </div>
            <div className="form-group">
              <label>Subject code</label>
              <input value={subjectCode} onChange={(e) => setSubjectCode(e.target.value)} required />
            </div>
            <button className="primary-btn" disabled={savingSubject}>
              {savingSubject ? "Adding..." : "Add Subject"}
            </button>
          </form>
        </section>
      </div>

      <section className="card section">
        <div className="section-heading">
          <div>
            <h2>Students</h2>
            <p className="muted">Registered student accounts</p>
          </div>
          <strong>{students.length}</strong>
        </div>
        {students.length === 0 ? (
          <p className="muted">No students have been added yet.</p>
        ) : (
          <div className="table-wrap">
            <table>
              <thead><tr><th>Name</th><th>Email</th></tr></thead>
              <tbody>
                {students.map((student) => (
                  <tr key={student.id}>
                    <td>{student.name}</td>
                    <td>{student.email}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      <section className="card section">
        <div className="section-heading">
          <div>
            <h2>Subjects</h2>
            <p className="muted">Subjects available in AttendAI</p>
          </div>
          <strong>{subjects.length}</strong>
        </div>
        {subjects.length === 0 ? (
          <p className="muted">No subjects have been added yet.</p>
        ) : (
          <div className="table-wrap">
            <table>
              <thead><tr><th>Subject code</th><th>Subject name</th></tr></thead>
              <tbody>
                {subjects.map((subject) => (
                  <tr key={subject.id}>
                    <td>{subject.code}</td>
                    <td>{subject.name}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </main>
  );
}

// RENDER APP
const rootElement = document.getElementById("root");

if (!rootElement) {
  throw new Error("Missing root element in index.html");
}

createRoot(rootElement).render(
  <React.StrictMode>
    <App />
  </React.StrictMode>
);
