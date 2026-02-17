from flask import Flask, request, jsonify, render_template, session, redirect, url_for
from flask_cors import CORS
import sqlite3
from werkzeug.security import generate_password_hash, check_password_hash
import random
import string

import smtplib
from email.message import EmailMessage

EMAIL_ADDRESS = "arbazbablu2@gmail.com"
EMAIL_PASSWORD = "psconjxxlmxgfzjk"

def send_reset_email(to_email, code):

    msg = EmailMessage()

    msg["Subject"] = "Password Reset Code"
    msg["From"] = EMAIL_ADDRESS
    msg["To"] = to_email

    msg.set_content(f"""
Your Expense Analyzer password reset code is:

{code}

If you did not request this, ignore this email.
""")

    with smtplib.SMTP_SSL("smtp.gmail.com", 465) as smtp:
        smtp.login(EMAIL_ADDRESS, EMAIL_PASSWORD)
        smtp.send_message(msg)


app = Flask(__name__)
app.secret_key = "super-secret-key"
CORS(app)

# ================= DATABASE =================


def get_db():
    conn = sqlite3.connect("database.db")
    conn.row_factory = sqlite3.Row
    return conn


def init_db():

    conn = get_db()

    # Users table
    conn.execute("""
        CREATE TABLE IF NOT EXISTS users (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            email TEXT UNIQUE,
            password TEXT
        )
    """)

    # Expenses table (USER LINKED)
    conn.execute("""
        CREATE TABLE IF NOT EXISTS expenses (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            user TEXT,
            date TEXT,
            category TEXT,
            note TEXT,
            amount REAL
        )
    """)

    # Budget table (USER + MONTH LINKED)
    conn.execute("""
        CREATE TABLE IF NOT EXISTS budget (
            user TEXT,
            month TEXT,
            amount REAL,
            PRIMARY KEY(user, month)
        )
    """)
    
        # Password reset table
    conn.execute("""
        CREATE TABLE IF NOT EXISTS password_reset (
            email TEXT,
            code TEXT,
            created_at DATETIME DEFAULT CURRENT_TIMESTAMP
        )
    """)

    

    conn.commit()
    conn.close()


init_db()


# ================= PAGE ROUTES =================

@app.route("/")
def login_page():
    return render_template("index.html")


@app.route("/signup")
def signup_page():
    return render_template("signup.html")


@app.route("/dashboard")
def dashboard_page():

    if "user" not in session:
        return redirect("/")

    return render_template("dashboard.html")


# ================= AUTH =================

@app.route("/api/signup", methods=["POST"])
def signup_api():

    data = request.get_json()

    email = data.get("email")
    password = data.get("password")

    hashed_password = generate_password_hash(password)

    conn = get_db()

    try:

        conn.execute(
            "INSERT INTO users (email, password) VALUES (?,?)",
            (email, hashed_password)
        )

        conn.commit()

    except:
        return jsonify({
            "success": False,
            "message": "User already exists"
        })

    finally:
        conn.close()

    return jsonify({"success": True})



@app.route("/api/login", methods=["POST"])
def login_api():

    data = request.get_json()

    email = data.get("email")
    password = data.get("password")

    conn = get_db()

    user = conn.execute(
        "SELECT * FROM users WHERE email=?",
        (email,)
    ).fetchone()

    conn.close()

    if user and check_password_hash(user["password"], password):

        session["user"] = email

        return jsonify({"success": True})

    else:

        return jsonify({
            "success": False,
            "message": "Invalid credentials"
        })


@app.route("/api/logout", methods=["POST"])
def logout_api():

    session.clear()

    return jsonify({"success": True})


@app.route("/api/request-reset", methods=["POST"])
def request_reset():

    data = request.get_json()

    email = data.get("email")

    conn = get_db()

    user = conn.execute(
        "SELECT * FROM users WHERE email=?",
        (email,)
    ).fetchone()

    if not user:
        return jsonify({
            "success": False,
            "message": "Email not found"
        })

    import random

    code = str(random.randint(100000,999999))

    conn.execute(
        "INSERT INTO password_reset (email, code) VALUES (?,?)",
        (email, code)
    )

    conn.commit()
    conn.close()

    # TEMP TEST (IMPORTANT)
    send_reset_email(email, code)


    return jsonify({"success": True})



@app.route("/api/verify-reset", methods=["POST"])
def verify_reset():

    data = request.get_json()

    email = data.get("email")
    code = data.get("code")
    password = data.get("password")

    conn = get_db()

    record = conn.execute(
        "SELECT * FROM password_reset WHERE email=? AND code=?",
        (email, code)
    ).fetchone()

    if not record:
        return jsonify({"success": False, "message": "Invalid code"})

    from werkzeug.security import generate_password_hash

    hashed = generate_password_hash(password)

    conn.execute(
        "UPDATE users SET password=? WHERE email=?",
        (hashed, email)
    )

    conn.execute(
        "DELETE FROM password_reset WHERE email=?",
        (email,)
    )

    conn.commit()
    conn.close()

    return jsonify({"success": True})



@app.route("/forgot")
def forgot_page():
    return render_template("forgot.html")



# ================= EXPENSES =================

@app.route("/api/expenses", methods=["GET", "POST"])
def expenses_api():

    if "user" not in session:
        return jsonify({"error": "Unauthorized"}), 401


    user = session["user"]

    conn = get_db()

    if request.method == "POST":

        data = request.get_json()

        conn.execute("""
            INSERT INTO expenses (user, date, category, note, amount)
            VALUES (?, ?, ?, ?, ?)
        """, (
            user,
            data.get("date"),
            data.get("category"),
            data.get("note"),
            data.get("amount")
        ))

        conn.commit()

    rows = conn.execute("""
        SELECT * FROM expenses
        WHERE user=?
        ORDER BY date DESC
    """, (user,)).fetchall()

    conn.close()

    return jsonify([dict(r) for r in rows])


@app.route("/api/expenses/<int:id>", methods=["DELETE"])
def delete_expense(id):
    if "user" not in session:
        return jsonify({"error": "Unauthorized"}), 401


    user = session.get("user")

    conn = get_db()

    conn.execute(
        "DELETE FROM expenses WHERE id=? AND user=?",
        (id, user)
    )

    conn.commit()
    conn.close()

    return jsonify({"success": True})


@app.route("/api/delete-month/<month>", methods=["DELETE"])
def delete_month(month):
    if "user" not in session:
        return jsonify({"error": "Unauthorized"}), 401


    user = session.get("user")

    conn = get_db()

    conn.execute("""
        DELETE FROM expenses
        WHERE user=? AND substr(date,1,7)=?
    """, (user, month))

    conn.commit()
    conn.close()

    return jsonify({"success": True})


# ================= BUDGET =================

@app.route("/api/budget/<month>", methods=["GET", "POST", "DELETE"])
def budget_api(month):
    if "user" not in session:
        return jsonify({"error": "Unauthorized"}), 401


    user = session.get("user")

    conn = get_db()

    # SAVE BUDGET
    if request.method == "POST":

        amount = request.json.get("amount")

        conn.execute("""
            INSERT OR REPLACE INTO budget (user, month, amount)
            VALUES (?, ?, ?)
        """, (user, month, amount))

        conn.commit()

    # DELETE BUDGET
    elif request.method == "DELETE":

        conn.execute("""
            DELETE FROM budget
            WHERE user=? AND month=?
        """, (user, month))

        conn.commit()

    # GET BUDGET
    row = conn.execute("""
        SELECT amount FROM budget
        WHERE user=? AND month=?
    """, (user, month)).fetchone()

    # GET TOTAL SPENT FOR MONTH
    total = conn.execute("""
        SELECT IFNULL(SUM(amount),0)
        FROM expenses
        WHERE user=? AND substr(date,1,7)=?
    """, (user, month)).fetchone()[0]

    conn.close()

    budget_amount = row["amount"] if row else 0

    return jsonify({
        "budget": budget_amount,
        "total": total,
        "remaining": budget_amount - total
    })
@app.route("/api/expenses/<int:id>", methods=["PUT"])
def update_expense(id):

    if "user" not in session:
        return jsonify({"error":"Unauthorized"}), 401

    user = session["user"]

    data = request.get_json()

    conn = get_db()

    conn.execute("""
        UPDATE expenses
        SET date=?, category=?, note=?, amount=?
        WHERE id=? AND user=?
    """, (
        data.get("date"),
        data.get("category"),
        data.get("note"),
        data.get("amount"),
        id,
        user
    ))

    conn.commit()
    conn.close()

    return jsonify({"success": True})


if __name__ == "__main__":
    app.run(debug=True)
