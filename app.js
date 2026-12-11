import { Horizon, Networks, Asset, Operation, TransactionBuilder, BASE_FEE } from "https://esm.sh/@stellar/stellar-sdk@16.4.1?bundle&target=es2022";
import { calculatePayroll, formatNaira, createPaymentLock, isStellarTestnet } from "./payroll.js";

const STORAGE_KEY = "wagebridge.workspace.v1";
const state = loadState();
let connectedAddress = "";
const paymentLock = createPaymentLock();
let toastTimer;

function loadState() {
  try {
    const saved = JSON.parse(localStorage.getItem(STORAGE_KEY) || "{}");
    return {
      employees: Array.isArray(saved.employees) ? saved.employees : [],
      batches: Array.isArray(saved.batches) ? saved.batches : [],
      payments: Array.isArray(saved.payments) ? saved.payments : [],
      settings: saved.settings || { assetCode: "USDC", issuer: "" }
    };
  } catch { return { employees: [], batches: [], payments: [], settings: { assetCode: "USDC", issuer: "" } }; }
}
function persist() { localStorage.setItem(STORAGE_KEY, JSON.stringify(state)); }
function escapeHtml(value="") {
  return String(value).replace(/[&<>"']/g, char => ({ "&":"&amp;", "<":"&lt;", ">":"&gt;", '"':"&quot;", "'":"&#39;" }[char]));
}
function toast(message) {
  const el = document.querySelector("#toast");
  el.textContent = message; el.classList.add("show");
  clearTimeout(toastTimer); toastTimer = setTimeout(() => el.classList.remove("show"), 3600);
}
function setView(name) {
  document.querySelectorAll(".view").forEach(v => v.classList.toggle("active", v.id === `view-${name}`));
  document.querySelectorAll(".nav-item").forEach(b => b.classList.toggle("active", b.dataset.view === name));
  document.querySelector("#page-crumb").textContent = ({ overview:"Overview", employees:"Employees", payroll:"Payroll", payments:"Payment history", settings:"Settings" })[name];
  render();
}
function render() { renderOverview(); renderEmployees(); renderPayroll(); renderPayments(); }
function renderOverview() {
  const active = state.employees.filter(e => e.active !== false);
  document.querySelector("#stat-employees").textContent = active.length;
  document.querySelector("#stat-payroll").textContent = formatNaira(calculatePayroll(active));
  document.querySelector("#stat-runs").textContent = state.batches.length;
  document.querySelector("#stat-paid").textContent = state.payments.filter(p => p.status === "SUCCESS").length;
  const recent = document.querySelector("#recent-activity");
  if (!state.batches.length) { recent.className = "empty-state"; recent.innerHTML = '<div class="empty-icon">↗</div><strong>No payroll activity yet</strong><p>Your payroll runs will appear here.</p>'; return; }
  recent.className = "payroll-list";
  recent.innerHTML = state.batches.slice(-4).reverse().map(b => `<div class="payroll-person"><div><strong>${escapeHtml(b.period)} payroll</strong><small>${b.employeeCount} employees · ${new Date(b.createdAt).toLocaleDateString()}</small></div><b>${formatNaira(b.totalNgn)}</b></div>`).join("");
}
function renderEmployees() {
  const query = (document.querySelector("#employee-search")?.value || "").toLowerCase();
  const filtered = state.employees.filter(e => [e.name,e.email,e.role].some(v => String(v).toLowerCase().includes(query)));
  document.querySelector("#employee-count").textContent = `${state.employees.length} employee${state.employees.length===1?"":"s"}`;
  document.querySelector("#employee-empty").classList.toggle("hidden", filtered.length > 0);
  document.querySelector("#employee-rows").innerHTML = filtered.map(e => `<tr><td><strong>${escapeHtml(e.name)}</strong><small>${escapeHtml(e.email)}</small></td><td>${escapeHtml(e.role)}</td><td><strong>${formatNaira(e.salary)}</strong></td><td>${e.wallet ? `<span title="${escapeHtml(e.wallet)}">${escapeHtml(e.wallet.slice(0,7))}…${escapeHtml(e.wallet.slice(-5))}</span>` : '<span class="muted">Not added</span>'}</td><td><span class="status">${e.active===false?"Inactive":"Active"}</span></td><td><button class="row-action" data-edit="${e.id}">Edit</button> <button class="row-action" data-delete="${e.id}">Remove</button></td></tr>`).join("");
}
function renderPayroll() {
  const active = state.employees.filter(e => e.active !== false);
  const list = document.querySelector("#payroll-preview");
  list.innerHTML = active.length ? active.map(e => `<div class="payroll-person"><div><strong>${escapeHtml(e.name)}</strong><small>${escapeHtml(e.role)}</small></div><b>${formatNaira(e.salary)}</b></div>`).join("") : '<div class="empty-state"><strong>No active employees yet</strong><p>Add employees before preparing payroll.</p></div>';
  document.querySelector("#payroll-total").textContent = formatNaira(calculatePayroll(active));
}
function renderPayments() {
  const rows = document.querySelector("#payment-rows");
  const items = [...state.payments].reverse();
  document.querySelector("#payment-empty").classList.toggle("hidden", items.length > 0);
  rows.innerHTML = items.map(p => `<tr><td>${new Date(p.createdAt).toLocaleDateString()}</td><td><strong>${escapeHtml(p.employeeName || p.label)}</strong><small>${escapeHtml(p.batchPeriod || "Payroll")}</small></td><td><strong>${escapeHtml(p.amount)}</strong></td><td>${escapeHtml(p.assetCode)}</td><td><span class="status ${p.status==="SUCCESS"?"":p.status==="FAILED"?"failed":"pending"}">${escapeHtml(p.status)}</span></td><td>${p.txHash ? `<a class="row-action" href="https://stellar.expert/explorer/testnet/tx/${encodeURIComponent(p.txHash)}" target="_blank" rel="noopener noreferrer">View tx ↗</a>` : (p.status==="PENDING" || p.status==="FAILED") ? `<button class="row-action" data-pay="${p.id}">Pay on Testnet</button>` : '<span class="muted">Not on-chain</span>'}</td></tr>`).join("");
}
function showEmployeeForm(employee) {
  const form = document.querySelector("#employee-form");
  form.classList.remove("hidden");
  document.querySelector("#employee-form-title").textContent = employee ? "Edit employee" : "Add employee";
  document.querySelector("#employee-id").value = employee?.id || "";
  document.querySelector("#employee-name").value = employee?.name || "";
  document.querySelector("#employee-email").value = employee?.email || "";
  document.querySelector("#employee-role").value = employee?.role || "";
  document.querySelector("#employee-salary").value = employee?.salary || "";
  document.querySelector("#employee-wallet").value = employee?.wallet || "";
  form.scrollIntoView({ behavior:"smooth", block:"center" });
}
function closeEmployeeForm() { document.querySelector("#employee-form").classList.add("hidden"); document.querySelector("#employee-form").reset(); document.querySelector("#employee-id").value=""; }
function validPublicKey(key) { return /^G[A-Z2-7]{55}$/.test(key); }
async function connectWallet() {
  try {
    const Freighter = window.freighterApi;
    if (!Freighter || typeof Freighter.isConnected !== "function") throw new Error("Wallet API did not load. Refresh the page and check that the wallet extension is enabled.");
    const availability = await Freighter.isConnected();
    if (availability.error) throw new Error(availability.error.message || "Could not check for Freighter.");
    if (!availability.isConnected) throw new Error("Freighter is not installed in this browser.");
    const result = await Freighter.requestAccess();
    if (result.error) throw new Error(result.error.message || "Wallet connection was not approved.");
    if (typeof Freighter.getNetwork !== "function") throw new Error("Your wallet does not provide network details. Update Freighter/Varial and try again.");
    const networkInfo = await Freighter.getNetwork();
    if (!isStellarTestnet(networkInfo, Networks.TESTNET)) throw new Error("Your wallet is not confirmed on Stellar Testnet. Switch to Testnet in Freighter, then reconnect.");
    connectedAddress = result.address || "";
    if (!validPublicKey(connectedAddress)) throw new Error("Freighter did not return a valid public address.");
    document.querySelector("#wallet-status-title").textContent = "Wallet connected";
    document.querySelector("#wallet-status-detail").textContent = connectedAddress.slice(0,8)+"…"+connectedAddress.slice(-6);
    document.querySelector("#connect-wallet").textContent = "Wallet connected";
    toast("Freighter wallet connected.");
  } catch (error) { toast(error.message || "Could not connect to Freighter. Install or unlock the extension and try again."); }
}
async function sendTestnetPayment(employee, batch) {
  const paymentKey = batch.id + ":" + employee.id;
  if (!paymentLock.tryAcquire(paymentKey)) { toast("A payment attempt for this employee is already in progress."); return; }
  const release = () => paymentLock.release(paymentKey);
  try {
    if (!connectedAddress) throw new Error("Connect your Freighter wallet first.");
    if (!validPublicKey(employee.wallet || "")) throw new Error("This employee needs a valid Stellar public wallet address.");
    const issuer = state.settings.issuer.trim();
    const code = (batch.assetCode || state.settings.assetCode).trim().toUpperCase();
    if (code !== "XLM" && !validPublicKey(issuer)) throw new Error("Add a valid Testnet asset issuer in Settings first.");
    if (!/^[A-Z0-9]{1,12}$/.test(code)) throw new Error("Asset code must contain 1–12 letters or numbers.");
    const rate = Number(document.querySelector("#exchange-rate").value);
    if (!(rate > 0)) throw new Error("Enter a verified NGN-per-token conversion rate in the payroll form.");
    const amount = (Number(employee.salary) / rate).toFixed(7);
    if (!(Number(amount) > 0)) throw new Error("The converted payment amount must be greater than zero.");
    const pendingPayment = state.payments.find(p => p.employeeId === employee.id && p.batchId === batch.id && (p.status === "PENDING" || p.status === "FAILED"));
    const server = new Horizon.Server("https://horizon-testnet.stellar.org");
    const source = await server.loadAccount(connectedAddress);
    const asset = code === "XLM" ? Asset.native() : new Asset(code, issuer);
    const tx = new TransactionBuilder(source, { fee: BASE_FEE, networkPassphrase: Networks.TESTNET })
      .addOperation(Operation.payment({ destination: employee.wallet, asset, amount }))
      .setTimeout(180).build();
    const Freighter = window.freighterApi;
    if (!Freighter || typeof Freighter.signTransaction !== "function") throw new Error("Wallet signing API is unavailable. Refresh the page and reconnect your wallet.");
    if (typeof Freighter.getNetwork !== "function") throw new Error("Wallet network details are unavailable. Update Freighter/Varial before signing.");
    const networkInfo = await Freighter.getNetwork();
    if (!isStellarTestnet(networkInfo, Networks.TESTNET)) throw new Error("Payment blocked: your wallet is no longer confirmed on Stellar Testnet. Switch networks and reconnect.");
    const signed = await Freighter.signTransaction(tx.toXDR(), { networkPassphrase: networkInfo.networkPassphrase });
    if (signed.error) throw new Error(signed.error.message || "Transaction signing was rejected.");
    if (!signed.signedTxXdr) throw new Error("Wallet did not return a signed transaction.");
    const signedTx = TransactionBuilder.fromXDR(signed.signedTxXdr, Networks.TESTNET);
    const result = await server.submitTransaction(signedTx);
    if (pendingPayment) Object.assign(pendingPayment, { amount, assetCode:code, status:"SUCCESS", txHash:result.hash, createdAt:new Date().toISOString(), error:"" });
    else state.payments.push({ id:crypto.randomUUID(), employeeId:employee.id, batchId:batch.id, employeeName:employee.name, amount, assetCode:code, status:"SUCCESS", txHash:result.hash, createdAt:new Date().toISOString(), batchPeriod:batch.period });
    persist(); render(); toast("Testnet payment submitted successfully.");
  } catch (error) {
    const message = error?.response?.data?.extras?.result_codes?.operations?.[0] || error.message || "Payment failed.";
    const payment = state.payments.find(p => p.employeeId === employee.id && p.batchId === batch.id);
    if (payment) Object.assign(payment, { status:"FAILED", txHash:"", error:String(message), createdAt:new Date().toISOString() });
    else state.payments.push({ id:crypto.randomUUID(), employeeId:employee.id, batchId:batch.id, employeeName:employee.name, amount:"", assetCode:batch.assetCode, status:"FAILED", txHash:"", createdAt:new Date().toISOString(), batchPeriod:batch.period, error:String(message) });
    persist(); render(); toast(`Payment failed: ${String(message).slice(0,150)}`);
  } finally { release(); }
}
document.querySelectorAll("[data-view]").forEach(b => b.addEventListener("click", () => setView(b.dataset.view)));
document.querySelectorAll("[data-goto]").forEach(b => b.addEventListener("click", () => setView(b.dataset.goto)));
document.querySelector("#open-employee-form").addEventListener("click", () => showEmployeeForm());
document.querySelector("#empty-add-employee").addEventListener("click", () => showEmployeeForm());
document.querySelector("#close-employee-form").addEventListener("click", closeEmployeeForm);
document.querySelector("#cancel-employee").addEventListener("click", closeEmployeeForm);
document.querySelector("#employee-search").addEventListener("input", renderEmployees);
document.querySelector("#employee-rows").addEventListener("click", e => {
  const edit = e.target.closest("[data-edit]"); const remove = e.target.closest("[data-delete]");
  if (edit) { const employee=state.employees.find(x=>x.id===edit.dataset.edit); if(employee) showEmployeeForm(employee); }
  if (remove && confirm("Remove this employee from the workspace?")) { state.employees=state.employees.filter(x=>x.id!==remove.dataset.delete); persist(); render(); toast("Employee removed."); }
});
document.querySelector("#employee-form").addEventListener("submit", e => {
  e.preventDefault();
  const id=document.querySelector("#employee-id").value;
  const wallet=document.querySelector("#employee-wallet").value.trim().toUpperCase();
  if (wallet && !validPublicKey(wallet)) { toast("Stellar wallet must be a valid G… public address."); return; }
  const employee={ id:id||crypto.randomUUID(), name:document.querySelector("#employee-name").value.trim(), email:document.querySelector("#employee-email").value.trim(), role:document.querySelector("#employee-role").value.trim(), salary:Number(document.querySelector("#employee-salary").value), wallet, active:true };
  if (!employee.name || !employee.email || !employee.role || !(employee.salary>0)) { toast("Complete all required fields with a valid salary."); return; }
  const index=state.employees.findIndex(x=>x.id===id);
  if(index>=0) state.employees[index]={...state.employees[index],...employee}; else state.employees.push(employee);
  persist(); closeEmployeeForm(); render(); toast(index>=0?"Employee updated.":"Employee added.");
});
document.querySelector("#record-payroll").addEventListener("click", () => {
  const employees=state.employees.filter(e=>e.active!==false);
  if(!employees.length) { toast("Add at least one active employee before recording payroll."); return; }
  const period=document.querySelector("#payroll-period").value;
  if(!period) { toast("Choose a payroll period."); return; }
  if(state.batches.some(b=>b.period===period)) { toast("A payroll batch for this period already exists."); return; }
  const batch={ id:crypto.randomUUID(), period, employeeCount:employees.length, totalNgn:calculatePayroll(employees), assetCode:document.querySelector("#payroll-asset").value, createdAt:new Date().toISOString(), employeeIds:employees.map(e=>e.id) };
  state.batches.push(batch); persist(); render();
  toast("Payroll batch recorded. Open Payment history to submit employee payments.");
  const batchRows=employees.map(employee=>({ id:crypto.randomUUID(), employeeName:employee.name, amount:"Awaiting conversion", assetCode:batch.assetCode, status:"PENDING", txHash:"", createdAt:batch.createdAt, batchPeriod:period, employeeId:employee.id, batchId:batch.id }));
  state.payments.push(...batchRows); persist(); renderPayments();
});
document.querySelector("#payment-rows").addEventListener("click", e => {
  const button=e.target.closest("button.row-action"); if(!button) return;
  const tr=button.closest("tr"); const index=[...document.querySelectorAll("#payment-rows tr")].indexOf(tr);
  const item=[...state.payments].reverse()[index]; if(!item||!(item.status==="PENDING"||item.status==="FAILED")) return;\n  button.disabled=true;
  const employee=state.employees.find(x=>x.id===item.employeeId); const batch=state.batches.find(x=>x.id===item.batchId);
  if(employee&&batch) sendTestnetPayment(employee,batch);
});
document.querySelector("#settings-form").addEventListener("submit", e => {
  e.preventDefault();
  const code=document.querySelector("#asset-code").value.trim().toUpperCase();
  const issuer=document.querySelector("#asset-issuer").value.trim().toUpperCase();
  if(!/^[A-Z0-9]{1,12}$/.test(code)) { toast("Enter a valid asset code."); return; }
  if(issuer && !validPublicKey(issuer)) { toast("Issuer must be a valid Stellar G… public address."); return; }
  state.settings={assetCode:code,issuer}; persist(); toast("Payment configuration saved.");
});
document.querySelector("#asset-code").value=state.settings.assetCode;
document.querySelector("#asset-issuer").value=state.settings.issuer;
document.querySelector("#connect-wallet").addEventListener("click", connectWallet);
document.querySelector("#settings-connect").addEventListener("click", connectWallet);
document.querySelector("#clear-local-data").addEventListener("click", () => {
  if(!confirm("This permanently clears employees, payroll batches, payment records and settings stored in this browser. Continue?")) return;
  localStorage.removeItem(STORAGE_KEY); location.reload();
});
document.querySelector("#export-history").addEventListener("click", () => {
  const rows=[["Date","Employee","Amount","Asset","Status","Transaction hash"],...state.payments.map(p=>[p.createdAt,p.employeeName||p.label,p.amount,p.assetCode,p.status,p.txHash||""])];
  const csv=rows.map(row=>row.map(v=>'"'+String(v??"").replace(/"/g,'""')+'"').join(",")).join("\n");
  const url=URL.createObjectURL(new Blob([csv],{type:"text/csv"})); const a=document.createElement("a"); a.href=url; a.download="wagebridge-payment-history.csv"; a.click(); URL.revokeObjectURL(url);
});
document.querySelector("#payroll-period").value=new Date().toISOString().slice(0,7);
render();