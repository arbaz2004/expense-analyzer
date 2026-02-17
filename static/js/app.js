const API_URL = "";

/*************************
 AUTH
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
    headers: {"Content-Type": "application/json"},
    body: JSON.stringify({email, password})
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
    alert("Enter email and password");
    return;
  }

  fetch("/api/signup", {
    method: "POST",
    headers: {"Content-Type": "application/json"},
    body: JSON.stringify({email, password})
  })
  .then(res => res.json())
  .then(data => {
    if(data.success){
      alert("Signup success");
      location.href = "/";
    }else{
      alert(data.message);
    }
  });
}

function logout() {
  fetch("/api/logout", {method: "POST"})
  .then(() => location.href = "/");
}

/*************************
 GLOBAL STATE
*************************/

let allExpenses = [];
let budget = 0;
let activeMonth = new Date().toISOString().slice(0,7);

/*************************
 LOAD DATA
*************************/

function loadAll(){

  fetch("/api/expenses")
  .then(r=>r.json())
  .then(data=>{
    allExpenses=data;
    renderDashboard();
    renderMonthlySummary();
  });

  fetch(`/api/budget/${activeMonth}`)
  .then(r=>r.json())
  .then(data=>{
    budget=data.budget || 0;
    renderDashboard();
  });
}


/*************************
 EXPENSES
*************************/

function saveExpense(){

  const amount = document.getElementById("amount").value;
  const category = document.getElementById("category").value;
  const note = document.getElementById("note").value;
  const date = document.getElementById("date").value;

  if(!amount || !category || !date){
    alert("Fill required fields");
    return;
  }

  if(editingId){

    fetch(`/api/expenses/${editingId}`,{

      method:"PUT",

      headers:{
        "Content-Type":"application/json"
      },

      body:JSON.stringify({
        amount,
        category,
        note,
        date
      })

    })
    .then(()=>{
      editingId = null;
      document.getElementById("addExpenseBtn").innerText="Add";
      clearForm();
      loadAll();
    });

  }
  else{

    fetch("/api/expenses",{

      method:"POST",

      headers:{
        "Content-Type":"application/json"
      },

      body:JSON.stringify({
        amount,
        category,
        note,
        date
      })

    })
    .then(()=>{
      clearForm();
      loadAll();
    });

  }
}
function clearForm(){

  document.getElementById("amount").value="";
  document.getElementById("category").value="";
  document.getElementById("note").value="";
  document.getElementById("date").value="";

}


function deleteExpense(id){
  fetch(`/api/expenses/${id}`,{
    method:"DELETE"
  })
  .then(()=> loadAll());
}

/*************************
 BUDGET
*************************/

function saveBudget(){

  const amount = document.getElementById("budgetInput").value;

  if(!amount){
    alert("Enter budget");
    return;
  }

  fetch(`/api/budget/${activeMonth}`,{
    method:"POST",
    headers:{
      "Content-Type":"application/json"
    },
    body:JSON.stringify({amount})
  })
  .then(()=> loadAll());
}
function deleteBudget(){

  if(!confirm("Delete budget for this month?")) return;

  fetch(`/api/budget/${activeMonth}`,{
    method:"DELETE"
  })
  .then(()=>{
    budget = 0;
    loadAll();
  });
}


/*************************
 DASHBOARD
*************************/

function renderDashboard(){

  const table = document.getElementById("expenseTable");
  if(!table) return;

  table.innerHTML="";

  const monthExpenses = allExpenses.filter(e =>
    e.date.startsWith(activeMonth)
  );

  let total=0;

  monthExpenses.forEach(e=>{

    total+=Number(e.amount);

    table.innerHTML+=`
    <tr>
      <td>${e.date}</td>
      <td>${e.category}</td>
      <td>${e.note||""}</td>
      <td>₹${e.amount}</td>
      <td>

  <button class="secondary"
    onclick="editExpense(${e.id}, '${e.date}', '${e.category}', '${e.note}', ${e.amount})">
    ✏ Edit
  </button>

  <button class="danger"
    onclick="deleteExpense(${e.id})">
    🗑 Delete
  </button>

</td>

    </tr>`;
  });

  const remaining = budget-total;
  // Progress bar logic
const progressBar = document.getElementById("budgetProgressBar");
const progressText = document.getElementById("budgetProgressText");

if (budget > 0) {

  const percent = Math.min((total / budget) * 100, 100);

  progressBar.style.width = percent + "%";

  progressText.innerText = percent.toFixed(1) + "% used";

  progressBar.classList.remove("green","orange","red");

  if(percent < 50)
    progressBar.classList.add("green");
  else if(percent < 80)
    progressBar.classList.add("orange");
  else
    progressBar.classList.add("red");

}
else {

  progressBar.style.width = "0%";
  progressText.innerText = "No budget set";

}
// Show new month alert if budget is 0
const alertBox = document.getElementById("newMonthAlert");

if(alertBox){

  if(budget === 0){
    alertBox.style.display = "block";
  }
  else{
    alertBox.style.display = "none";
  }

}


  document.getElementById("budgetAmount").innerText=`₹${budget}`;
  document.getElementById("totalSpent").innerText=`₹${total}`;
  document.getElementById("remainingBalance").innerText=`₹${remaining}`;

  
}

/*************************
 MONTHLY SUMMARY
*************************/

function renderMonthlySummary(){

  const table = document.getElementById("monthlySummaryTable");

  if(!table){
    console.log("monthlySummaryTable not found");
    return;
  }

  table.innerHTML="";

  let summary={};

  allExpenses.forEach(e=>{

    if(!e.date) return;

    const month=e.date.slice(0,7);

    summary[month]=(summary[month]||0)+Number(e.amount);
  });

  Object.keys(summary).sort().reverse().forEach(month=>{

    table.innerHTML+=`
      <tr>
        <td>
          <span class="month-link" onclick="viewMonthDetails('${month}')">
            ${month}
          </span>
        </td>
        <td>₹${summary[month]}</td>
        <td>
          <button class="danger" onclick="deleteMonth('${month}')">
            🗑 Delete
          </button>
        </td>
      </tr>
    `;
  });
}


function deleteMonth(month){
  fetch(`/api/delete-month/${month}`,{
    method:"DELETE"
  })
  .then(()=> loadAll());
}

/*************************
 MONTH SWITCHING
*************************/

function viewMonthDetails(month){

  activeMonth = month;

  document.getElementById("backToCurrentWrapper").style.display="block";

  showDashboard();

  loadAll();
}

function backToCurrentMonth(){

  activeMonth = new Date().toISOString().slice(0,7);

  document.getElementById("backToCurrentWrapper").style.display="none";

  loadAll();
}

/*************************
 NAVIGATION
*************************/

function showDashboard(){
  document.getElementById("dashboardView").style.display="block";
  document.getElementById("summaryView").style.display="none";
}

function showSummary(){

  document.getElementById("dashboardView").style.display="none";

  document.getElementById("summaryView").style.display="block";

  renderMonthlySummary(); // IMPORTANT
}

function exportPDF(){

  const { jsPDF } = window.jspdf;

  const doc = new jsPDF();

  doc.setFont("Helvetica", "Normal");

  doc.setFontSize(18);
  doc.text("Expense Report", 20, 20);

  doc.setFontSize(12);

  doc.text(`Month: ${activeMonth}`, 20, 35);
  doc.text(`Budget: Rs ${budget}`, 20, 45);

  const monthExpenses = allExpenses.filter(e =>
    e.date.startsWith(activeMonth)
  );

  // Convert data for table
  const tableData = monthExpenses.map(e => [
    e.date,
    e.category,
    e.note || "",
    "Rs " + e.amount
  ]);

  doc.autoTable({
    startY: 60,
    head: [["Date", "Category", "Note", "Amount"]],
    body: tableData,
    theme: "grid",
    styles: {
      font: "Helvetica",
      fontSize: 11
    },
    headStyles: {
      fillColor: [79, 70, 229]
    }
  });

  doc.save(`expense-report-${activeMonth}.pdf`);
}


function exportMonthlySummaryPDF(){

  const { jsPDF } = window.jspdf;

  const doc = new jsPDF();

  doc.setFontSize(18);
  doc.text("Monthly Expense Summary", 20, 20);

  let summary = {};

  allExpenses.forEach(e => {

    const month = e.date.slice(0,7);

    summary[month] = (summary[month] || 0) + Number(e.amount);

  });

  const tableData = Object.keys(summary)
    .sort()
    .reverse()
    .map(month => [
      month,
      "Rs " + summary[month]
    ]);

  doc.autoTable({
    startY: 40,
    head: [["Month", "Total Spent"]],
    body: tableData,
    theme: "grid",
    headStyles: {
      fillColor: [79, 70, 229]
    }
  });

  doc.save("monthly-summary.pdf");
}

let editingId = null;

function editExpense(id, date, category, note, amount){

  editingId = id;

  document.getElementById("date").value = date;
  document.getElementById("category").value = category;
  document.getElementById("note").value = note;
  document.getElementById("amount").value = amount;

  document.querySelector("#addExpenseBtn").innerText = "Update";

}

function requestReset(){

  const email = document.getElementById("email").value;

  if(!email){
    alert("Enter email");
    return;
  }

  fetch("/api/request-reset", {
    method: "POST",
    headers: {
      "Content-Type": "application/json"
    },
    body: JSON.stringify({ email: email })
  })
  .then(response => response.json())
  .then(data => {
    if(data.success){
      alert("Reset code sent to your email");
    } else {
      alert(data.message);
    }
  })
  .catch(error => {
    console.error(error);
    alert("Error sending reset code");
  });
}


function resetPassword(){

  const email = document.getElementById("email").value;
  const code = document.getElementById("code").value;
  const password = document.getElementById("newPassword").value;

  fetch("/api/verify-reset", {
    method: "POST",
    headers: {
      "Content-Type": "application/json"
    },
    body: JSON.stringify({
      email: email,
      code: code,
      password: password
    })
  })
  .then(response => response.json())
  .then(data => {
    if(data.success){
      alert("Password reset successful");
      window.location.href = "/";
    } else {
      alert(data.message);
    }
  });
}



/*************************
 INIT
*************************/

document.addEventListener("DOMContentLoaded",()=>{
  loadAll();
});
