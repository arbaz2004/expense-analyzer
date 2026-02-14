/*************************
 🔐 AUTH
*************************/

function login() {
  const email = document.getElementById("email").value.trim();
  const password = document.getElementById("password").value.trim();

  if (!email || !password) {
    alert("Please enter email and password");
    return;
  }

  fetch("/api/login", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ email, password })
  })
  .then(res => res.json())
  .then(data => {
    if (data.success) {
      location.href = "/dashboard";
    } else {
      alert(data.message);
    }
  });
}

function signup() {
  const email = document.getElementById("email").value.trim();
  const password = document.getElementById("password").value.trim();

  if (!email || !password) {
    alert("Please enter email and password");
    return;
  }

  fetch("/api/signup", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ email, password })
  })
  .then(res => res.json())
  .then(data => {
    if (data.success) {
      alert("Signup successful. Please login.");
      location.href = "/";
    } else {
      alert(data.message);
    }
  });
}


function logout() {
  fetch("/api/logout", { method: "POST" })
    .then(() => (location.href = "/"));
}

/*************************
 📅 DATE HELPERS
*************************/
function getCurrentMonth() {
  return new Date().toISOString().slice(0, 7); // YYYY-MM
}

let activeMonth = getCurrentMonth();

/*************************
 📦 STATE
*************************/
let allExpenses = [];
let budget = 0;

/*************************
 🔁 MONTH CHANGE CHECK
*************************/
function checkMonthChange() {
  const savedMonth = localStorage.getItem("activeMonth");

  if (!savedMonth) {
    localStorage.setItem("activeMonth", activeMonth);
    localStorage.setItem("budget", "0");
    budget = 0;
    return;
  }

  if (savedMonth !== activeMonth) {
    // Month changed → reset budget ONLY
    localStorage.setItem("activeMonth", activeMonth);
    localStorage.setItem("budget", "0");
    budget = 0;
  }
}

/*************************
 💰 BUDGET
*************************/
function saveBudget() {
  const input = document.getElementById("budgetInput");
  const val = Number(input.value);

  if (val <= 0) {
    alert("Enter a valid budget");
    return;
  }

  budget = val;
  localStorage.setItem("budget", budget);
  input.value = "";

  renderDashboard();
}

/*************************
 ➕ ADD EXPENSE
*************************/
function addExpense() {
  const amount = document.getElementById("amount").value;
  const category = document.getElementById("category").value;
  const note = document.getElementById("note").value;
  const date = document.getElementById("date").value;

  if (!amount || !category || !date) {
    alert("Please fill Amount, Category and Date");
    return;
  }

  fetch("/api/expenses", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      amount,
      category,
      note,
      date
    })
  }).then(() => loadAll());

  document.getElementById("amount").value = "";
  document.getElementById("note").value = "";
}

/*************************
 ❌ DELETE EXPENSE
*************************/
function deleteExpense(id) {
  if (!confirm("Delete this expense?")) return;

  fetch(`/api/expenses/${id}`, { method: "DELETE" })
    .then(() => loadAll());
}

/*************************
 📊 LOAD ALL DATA
*************************/
function loadAll() {
  fetch("/api/expenses")
    .then(r => r.json())
    .then(data => {
      allExpenses = data;
      renderDashboard();
      renderMonthlySummary();
    });

  budget = Number(localStorage.getItem("budget")) || 0;
}

/*************************
 🖥️ DASHBOARD RENDER
*************************/
function renderDashboard() {
  const table = document.getElementById("expenseTable");
  if (!table) return;

  table.innerHTML = "";

  const monthExpenses = allExpenses.filter(e =>
    e.date.startsWith(activeMonth)
  );

  let total = 0;

  monthExpenses.forEach(e => {
    total += Number(e.amount);

    table.innerHTML += `
      <tr>
        <td>${e.date}</td>
        <td>${e.category}</td>
        <td>${e.note || ""}</td>
        <td>₹${e.amount}</td>
        <td>
          <button class="danger" onclick="deleteExpense(${e.id})">
            Delete
          </button>
        </td>
      </tr>
    `;
  });

  const remaining = budget - total;

  document.getElementById("budgetAmount").innerText = `₹${budget}`;
  document.getElementById("totalSpent").innerText = `₹${total}`;

  const remainingEl = document.getElementById("remainingBalance");
  remainingEl.innerText = `₹${remaining}`;

  // 🚨 AUTO WARNING (< 20%)
  if (budget > 0 && remaining <= budget * 0.2) {
    remainingEl.style.color = "red";
  } else {
    remainingEl.style.color = "green";
  }
}

/*************************
 📊 MONTHLY SUMMARY
*************************/
function renderMonthlySummary() {
  const table = document.getElementById("monthlySummaryTable");
  if (!table) return;

  const summary = {};

  allExpenses.forEach(e => {
    const month = e.date.slice(0, 7);
    summary[month] = (summary[month] || 0) + Number(e.amount);
  });

  table.innerHTML = "";

  Object.keys(summary)
    .sort()
    .forEach(month => {
      table.innerHTML += `
        <tr>
          <td>
  <span class="month-link" onclick="viewMonthDetails('${month}')">
    ${month}
  </span>
</td>

          <td>₹${summary[month]}</td>
          <td>
            <button class="danger" onclick="deleteMonth('${month}')">
              Delete
            </button>
          </td>
        </tr>
      `;
    });
}

/*************************
 🗑️ DELETE MONTH
*************************/
function deleteMonth(month) {
  if (!confirm(`Delete ALL expenses for ${month}?`)) return;

  fetch(`/api/delete-month/${month}`, {
    method: "DELETE"
  }).then(() => loadAll());
}

/*************************
 🔀 NAVIGATION
*************************/
function showDashboard() {
  document.getElementById("dashboardView").style.display = "block";
  document.getElementById("summaryView").style.display = "none";
  document.getElementById("navDashboard").classList.add("active");
  document.getElementById("navSummary").classList.remove("active");
}

function showSummary() {
  document.getElementById("dashboardView").style.display = "none";
  document.getElementById("summaryView").style.display = "block";
  document.getElementById("navDashboard").classList.remove("active");
  document.getElementById("navSummary").classList.add("active");
}
function viewMonthDetails(month) {
  // Switch to dashboard view
  document.getElementById("backToCurrentWrapper").style.display = "block";

  showDashboard();

  // Filter expenses by selected month
  const table = document.getElementById("expenseTable");
  table.innerHTML = "";

  const monthExpenses = allExpenses.filter(e =>
    e.date.startsWith(month)
  );

  let total = 0;

  monthExpenses.forEach(e => {
    total += Number(e.amount);

    table.innerHTML += `
      <tr>
        <td>${e.date}</td>
        <td>${e.category}</td>
        <td>${e.note || ""}</td>
        <td>₹${e.amount}</td>
        <td>-</td>
      </tr>
    `;
  });

  

  // Update totals (READ-ONLY VIEW)
  document.getElementById("totalSpent").innerText = `₹${total}`;
  document.getElementById("remainingBalance").innerText = "—";

  // Visual hint
  document.getElementById("remainingBalance").style.color = "#6b7280";
}
function backToCurrentMonth() {
  // Hide back button
  document.getElementById("backToCurrentWrapper").style.display = "none";

  // Restore dashboard for active month
  renderDashboard();
}


/*************************
 🚀 INIT
*************************/
document.addEventListener("DOMContentLoaded", () => {
  checkMonthChange();
  loadAll();
  showDashboard();
});
