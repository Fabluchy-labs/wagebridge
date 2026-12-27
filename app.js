import { calculatePayroll, formatNaira, validateEmployee, toCsv, getPaymentErrorInfo, getEmployeeSearchState, createPaymentLock, isStellarTestnet, createPendingPayments, checkRecipientAssetTrustline } from "./payroll.js";
import { simulateSorobanPayroll, authorizeAndSubmitSorobanPayroll, sorobanPayrollConfig } from "./soroban.js";

const STORAGE_KEY = "wagebridge.workspace.v1";
const state = loadState();
const paymentLock = createPaymentLock();
let connectedAddress = "";
let toastTimer;
let employeeFormReturnFocus = null;

function loadState() {
  try {
    const saved = JSON.parse(localStorage.getItem(STORAGE_KEY) || "{}");
    return {
      employees: Array.isArray(saved.employees) ? saved.employees : [],
      batches: Array.isArray(saved.batches) ? saved.batches : [],
      payments: Array.isArray(saved.payments) ? saved.payments : [],
      settings: saved.settings || { assetCode: "USDC", issuer: "" },
      demoMode: saved.demoMode === true
    };
  } catch { return { employees: [], batches: [], payments: [], settings: { assetCode: "USDC", issuer: "" }, demoMode: false }; }
}
function persist() { localStorage.setItem(STORAGE_KEY, JSON.stringify(state)); }
function seedDemoWorkspace() {
  if (state.employees.length || state.batches.length || state.payments.length) return false;
  const createdAt = "2026-11-30T10:00:00.000Z";
  const employees = [
    { id:"demo-ada", name:"Ada Okafor", email:"ada@example.test", role:"Product Designer", salary:450000, wallet:"", active:true },
    { id:"demo-daniel", name:"Daniel Musa", email:"daniel@example.test", role:"Software Engineer", salary:350000, wallet:"", active:true },
    { id:"demo-chika", name:"Chika Nwosu", email:"chika@example.test", role:"Operations Lead", salary:400000, wallet:"", active:true },
    { id:"demo-yusuf", name:"Yusuf Kabir", email:"yusuf@example.test", role:"Customer Success", salary:250000, wallet:"", active:true }
  ];
  const batch = { id:"demo-batch-nov-2026", period:"2026-11", employeeCount:4, totalNgn:1450000, assetCode:"USDC", exchangeRate:1500, createdAt, employeeIds:employees.map(employee=>employee.id), isDemo:true };
  state.employees = employees;
  state.batches = [batch];
  state.payments = employees.map((employee,index) => ({
    id:batch.id + ":" + employee.id, employeeId:employee.id, batchId:batch.id,
    employeeName:employee.name, amount:["300.0000000","233.3333333","266.6666667","166.6666667"][index],
    assetCode:"USDC", status:"DEMO", txHash:"", createdAt, batchPeriod:batch.period,
    error:"", errorCode:"", isDemo:true
  }));
  state.demoMode = true;
  persist();
  return true;
}
function openDashboard(withSampleData) {
  if (withSampleData && !state.employees.length && !state.batches.length && !state.payments.length) seedDemoWorkspace();
  document.querySelector("#marketing-landing").classList.add("hidden");
  document.querySelector(".app-shell").classList.remove("hidden");
  document.querySelector("#demo-banner").classList.toggle("hidden", !state.demoMode);
  render();
  window.scrollTo({ top:0, behavior:"auto" });
}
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
  document.querySelectorAll(".nav-item").forEach(b => { const current = b.dataset.view === name; b.classList.toggle("active", current); if (current) b.setAttribute("aria-current", "page"); else b.removeAttribute("aria-current"); });
  document.querySelector("#page-crumb").textContent = ({ overview:"Overview", employees:"Employees", payroll:"Payroll", payments:"Payment history", settings:"Settings" })[name];
  render();
  const heading = document.querySelector(`#view-${name} h1`);
  if (heading) { heading.focus({ preventScroll: true }); heading.scrollIntoView({ behavior: "auto", block: "start" }); }
}
function render() { renderOverview(); renderEmployees(); renderPayroll(); renderPayments(); }
function updateGreeting() {
  const hour = new Date().getHours();
  const greeting = hour >= 5 && hour < 12 ? "Good morning" : hour >= 12 && hour < 17 ? "Good afternoon" : "Good evening";
  const heading = document.querySelector("#greeting-text");
  if (heading) heading.textContent = greeting;
}
function renderOverview() {
  updateGreeting();
  document.querySelector("#current-date").textContent = new Intl.DateTimeFormat("en-NG", { weekday:"long", day:"numeric", month:"long", year:"numeric" }).format(new Date()).toUpperCase();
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
  const count = document.querySelector("#employee-count");
  count.textContent = query ? `${filtered.length} of ${state.employees.length} employees` : `${state.employees.length} employee${state.employees.length===1?"":"s"}`;
  const searchState = getEmployeeSearchState(state.employees.length, filtered.length, query);
  document.querySelector("#employee-empty").classList.toggle("hidden", searchState !== "empty");
  document.querySelector("#employee-no-results").classList.toggle("hidden", searchState !== "no-results");
  document.querySelector("#employee-rows").innerHTML = filtered.map(e => `<tr><td><strong>${escapeHtml(e.name)}</strong><small>${escapeHtml(e.email)}</small></td><td>${escapeHtml(e.role)}</td><td><strong>${formatNaira(e.salary)}</strong></td><td>${e.wallet ? `<span title="${escapeHtml(e.wallet)}">${escapeHtml(e.wallet.slice(0,7))}…${escapeHtml(e.wallet.slice(-5))}</span>` : '<span class="muted">Not added</span>'}</td><td><span class="status">${e.active===false?"Inactive":"Active"}</span></td><td><button class="row-action" data-edit="${e.id}" aria-label="Edit ${escapeHtml(e.name)}">Edit</button> <button class="row-action" data-delete="${e.id}" aria-label="Remove ${escapeHtml(e.name)}">Remove</button></td></tr>`).join("");
}
function renderPayroll() {
  const active = state.employees.filter(e => e.active !== false);
  const list = document.querySelector("#payroll-preview");
  list.innerHTML = active.length ? active.map(e => `<div class="payroll-person"><div><strong>${escapeHtml(e.name)}</strong><small>${escapeHtml(e.role)}</small></div><b>${formatNaira(e.salary)}</b></div>`).join("") : '<div class="empty-state"><strong>No active employees yet</strong><p>Add employees before preparing payroll.</p></div>';
  document.querySelector("#payroll-total").textContent = formatNaira(calculatePayroll(active));
}
async function previewLatestSorobanBatch() {
  const button = document.querySelector("#soroban-preview");
  const output = document.querySelector("#soroban-preview-result");
  const setOutput = (message, kind = "info") => {
    output.textContent = message;
    output.dataset.kind = kind;
    output.classList.remove("hidden");
  };
  const batch = [...state.batches].reverse().find(item => !item.isDemo);
  if (!batch) { setOutput("Record a real payroll batch before requesting a Soroban simulation.", "error"); return; }
  if (batch.assetCode !== "USDC" || state.settings.issuer !== sorobanPayrollConfig.trustedTokenIssuer) {
    setOutput("The deployed contract accepts only its configured Circle USDC Testnet token. Set the asset to USDC and verify the Circle Testnet issuer in Settings.", "error");
    return;
  }
  const batchPayments = state.payments.filter(item => item.batchId === batch.id);
  if (!batchPayments.length || batchPayments.some(item => item.status === "SUCCESS" || item.isDemo)) {
    setOutput("This batch has no eligible pending payments to preview, or it contains payments already marked successful.", "error");
    return;
  }
  if (!connectedAddress) { setOutput("Connect your employer Freighter wallet on Stellar Testnet first.", "error"); return; }
  let currentNetwork;
  try { currentNetwork = await window.freighterApi?.getNetwork?.(); }
  catch { setOutput("Could not verify the Freighter network. Reconnect your Testnet wallet and retry.", "error"); return; }
  if (!isStellarTestnet(currentNetwork, sorobanPayrollConfig.networkPassphrase)) {
    setOutput("Simulation blocked: Freighter must still be connected to Stellar Testnet.", "error");
    return;
  }

  button.disabled = true;
  button.textContent = "Simulating…";
  setOutput("Contacting Stellar Soroban Testnet. This is a simulation only; no transaction will be signed or submitted.");
  try {
    const payments = batchPayments.map(item => {
      const employee = state.employees.find(person => person.id === item.employeeId);
      if (!employee) throw new Error("An employee record for this batch could not be found.");
      return { recipient: employee.wallet, amount: item.amount };
    });
    const result = await simulateSorobanPayroll({ employer: connectedAddress, batchId: batch.id, payments });
    setOutput(
      "Simulation successful. " + result.paymentCount + " USDC payment(s) passed contract simulation for batch " + batch.id + ". Nothing was signed, submitted or transferred.",
      "success"
    );
  } catch (error) {
    setOutput("Soroban simulation did not pass: " + (error?.message || "Unknown simulation error") + ". No transaction was submitted.", "error");
  } finally {
    button.disabled = false;
    button.textContent = "Preview Soroban contract batch";
  }
}


async function authorizeLatestSorobanBatch() {
  const button = document.querySelector("#soroban-authorize");
  const output = document.querySelector("#soroban-preview-result");
  const setOutput = (message, kind = "info") => {
    output.textContent = message;
    output.dataset.kind = kind;
    output.classList.remove("hidden");
  };
  const batch = [...state.batches].reverse().find(item => !item.isDemo);
  if (!batch) { setOutput("Record a real payroll batch before authorizing a Soroban transaction.", "error"); return; }
  if (batch.assetCode !== "USDC" || state.settings.issuer !== sorobanPayrollConfig.trustedTokenIssuer) {
    setOutput("Only the configured Circle USDC Testnet asset can be paid by this contract.", "error"); return;
  }
  const batchPayments = state.payments.filter(item => item.batchId === batch.id);
  if (!batchPayments.length || batchPayments.some(item => item.status === "SUCCESS" || item.isDemo || item.txHash)) {
    setOutput("This batch contains no eligible pending payments, or at least one payment is already marked successful/on-chain.", "error"); return;
  }
  if (!connectedAddress) { setOutput("Connect your employer Freighter wallet on Stellar Testnet first.", "error"); return; }
  let currentNetwork;
  try { currentNetwork = await window.freighterApi?.getNetwork?.(); }
  catch { setOutput("Could not verify the Freighter network. Reconnect your Testnet wallet and retry.", "error"); return; }
  if (!isStellarTestnet(currentNetwork, sorobanPayrollConfig.networkPassphrase)) {
    setOutput("Submission blocked: Freighter must be connected to Stellar Testnet.", "error"); return;
  }

  let payments;
  try {
    payments = batchPayments.map(item => {
      const employee = state.employees.find(person => person.id === item.employeeId);
      if (!employee) throw new Error("An employee record for this batch could not be found.");
      return { recipient: employee.wallet, amount: item.amount };
    });
  } catch (error) { setOutput(error.message, "error"); return; }

  const total = payments.reduce((sum, item) => sum + Number(item.amount), 0);
  const summary = [
    "You are about to request a Soroban payroll transaction on STELLAR TESTNET.",
    "",
    "Contract: " + sorobanPayrollConfig.contractId,
    "Asset: Circle USDC Testnet",
    "Batch: " + batch.id,
    "Recipients: " + payments.length,
    "Total: " + total.toFixed(7) + " USDC",
    "",
    "Freighter will ask you to review and sign. If you approve, this submits the entire batch atomically. Continue?"
  ].join("\\n");
  if (!window.confirm(summary)) { setOutput("Submission cancelled. No transaction was signed or submitted."); return; }

  button.disabled = true;
  button.textContent = "Waiting for wallet…";
  try {
    setOutput("Requesting Soroban simulation and Freighter approval. Review the contract, token, batch and network in your wallet before approving.");
    const result = await authorizeAndSubmitSorobanPayroll({
      employer: connectedAddress,
      batchId: batch.id,
      payments,
      Freighter: window.freighterApi
    });
    if (!result.transactionHash) {
      setOutput("The network returned a result but no transaction hash was available. Check Testnet Explorer before retrying; do not submit this batch again yet.", "error");
      return;
    }
    for (const item of batchPayments) {
      item.status = "SUCCESS";
      item.txHash = result.transactionHash;
      item.error = "";
      item.errorCode = "";
    }
    persist();
    render();
    setOutput("Soroban payroll transaction confirmed on Testnet. " + result.paymentCount + " payment(s) were submitted in one atomic batch. Transaction: " + result.transactionHash, "success");
  } catch (error) {
    setOutput("Soroban submission failed or was rejected: " + (error?.message || "Unknown wallet/network error") + ". Check the batch on Testnet before retrying, to avoid duplicate submissions.", "error");
  } finally {
    button.disabled = false;
    button.textContent = "Review & authorize Testnet payroll";
  }
}

function renderPayments() {
  const rows = document.querySelector("#payment-rows");
  const items = [...state.payments].reverse();
  document.querySelector("#payment-empty").classList.toggle("hidden", items.length > 0);
  rows.innerHTML = items.map(p => `<tr><td>${new Date(p.createdAt).toLocaleDateString()}</td><td><strong>${escapeHtml(p.employeeName || p.label)}</strong><small>${escapeHtml(p.batchPeriod || "Payroll")}</small></td><td><strong>${escapeHtml(p.amount)}</strong></td><td>${escapeHtml(p.assetCode)}</td><td><span class="status ${p.status==="SUCCESS"?"":p.status==="FAILED"?"failed":"pending"}">${escapeHtml(p.status)}</span>${p.status==="FAILED" && p.error ? `<small class="muted">${escapeHtml(p.error)}</small>` : ""}</td><td>${p.txHash ? `<a class="row-action" href="https://stellar.expert/explorer/testnet/tx/${encodeURIComponent(p.txHash)}" target="_blank" rel="noopener noreferrer">View tx ↗</a>` : (p.status==="PENDING" || p.status==="FAILED") ? `<button class="row-action" data-pay="${p.id}" aria-label="Pay ${escapeHtml(p.employeeName || p.label || "employee")} on Stellar Testnet">Pay on Testnet</button>` : '<span class="muted">Not on-chain</span>'}</td></tr>`).join("");
}
function showEmployeeForm(employee) {
  employeeFormReturnFocus = document.activeElement;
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
  document.querySelector("#employee-name").focus({ preventScroll: true });
}
function clearEmployeeErrors() {
  document.querySelectorAll("#employee-form .field-error").forEach(el => { el.textContent = ""; el.classList.remove("visible"); });
  document.querySelectorAll("#employee-form [aria-invalid]").forEach(el => el.removeAttribute("aria-invalid"));
}
function showEmployeeErrors(errors) {
  clearEmployeeErrors();
  for (const [field, message] of Object.entries(errors)) {
    const input = document.querySelector("#employee-" + field);
    const error = document.querySelector("#employee-" + field + "-error");
    if (input) input.setAttribute("aria-invalid", "true");
    if (error) { error.textContent = message; error.classList.add("visible"); }
  }
  const first = Object.keys(errors)[0];
  if (first) document.querySelector("#employee-" + first)?.focus();
}
function closeEmployeeForm() {
  document.querySelector("#employee-form").classList.add("hidden");
  document.querySelector("#employee-form").reset();
  document.querySelector("#employee-id").value = "";
  clearEmployeeErrors();
  const returnTarget = employeeFormReturnFocus;
  employeeFormReturnFocus = null;
  requestAnimationFrame(() => {
    if (returnTarget?.isConnected) returnTarget.focus();
    else document.querySelector("#open-employee-form")?.focus();
  });
}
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
    if (typeof Freighter.getNetwork !== "function") throw new Error("Your wallet does not provide network details. Update Freighter and try again.");
    const networkInfo = await Freighter.getNetwork();
    if (!isStellarTestnet(networkInfo, "Test SDF Network ; September 2015")) throw new Error("Your wallet is not confirmed on Stellar Testnet. Switch to Testnet in Freighter, then reconnect.");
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
  const pendingPayment = state.payments.find(p => p.employeeId === employee.id && p.batchId === batch.id);
  try {
    if (!connectedAddress) throw new Error("Connect your Freighter wallet first.");
    if (!validPublicKey(employee.wallet || "")) throw new Error("This employee needs a valid Stellar public wallet address.");
    const issuer = String(state.settings.issuer || "").trim();
    const code = String(batch.assetCode || state.settings.assetCode).trim().toUpperCase();
    if (code !== "XLM" && !validPublicKey(issuer)) throw new Error("Add a valid Testnet asset issuer in Settings first.");
    if (!/^[A-Z0-9]{1,12}$/.test(code)) throw new Error("Asset code must contain 1–12 letters or numbers.");
    const rate = Number(batch.exchangeRate);
    if (!(rate > 0) || !Number.isFinite(rate)) throw new Error("This payroll batch has no saved conversion rate. Record a new batch with a valid rate.");
    const amount = pendingPayment?.amount || (Number(employee.salary) / rate).toFixed(7);
    if (!(Number(amount) > 0) || !Number.isFinite(Number(amount))) throw new Error("The converted payment amount must be greater than zero.");

    const { Horizon, Networks, Asset, Operation, TransactionBuilder, BASE_FEE } = await import("https://esm.sh/@stellar/stellar-sdk@16.4.1?bundle&target=es2022");
    const server = new Horizon.Server("https://horizon-testnet.stellar.org");
    const recipientCheck = await checkRecipientAssetTrustline(server, employee.wallet, code, issuer);
    if (!recipientCheck.ok) {
      const error = new Error(recipientCheck.reason);
      error.code = recipientCheck.reason;
      throw error;
    }
    const source = await server.loadAccount(connectedAddress);
    const asset = code === "XLM" ? Asset.native() : new Asset(code, issuer);
    const tx = new TransactionBuilder(source, { fee: BASE_FEE, networkPassphrase: Networks.TESTNET })
      .addOperation(Operation.payment({ destination: employee.wallet, asset, amount }))
      .setTimeout(180).build();
    const Freighter = window.freighterApi;
    if (!Freighter || typeof Freighter.signTransaction !== "function") throw new Error("Wallet signing API is unavailable. Refresh the page and reconnect your wallet.");
    if (typeof Freighter.getNetwork !== "function") throw new Error("Wallet network details are unavailable. Update Freighter before signing.");
    const networkInfo = await Freighter.getNetwork();
    if (!isStellarTestnet(networkInfo, Networks.TESTNET)) throw new Error("Payment blocked: your wallet is no longer confirmed on Stellar Testnet. Switch networks and reconnect.");
    const signed = await Freighter.signTransaction(tx.toXDR(), { networkPassphrase: networkInfo.networkPassphrase });
    if (signed.error) throw new Error(signed.error.message || "Transaction signing was rejected.");
    const signedXdr = signed.signedTxXdr;
    if (!signedXdr) throw new Error("Wallet did not return a signed transaction.");
    const signedTx = TransactionBuilder.fromXDR(signedXdr, Networks.TESTNET);
    const result = await server.submitTransaction(signedTx);
    Object.assign(pendingPayment, { amount, assetCode:code, status:"SUCCESS", txHash:result.hash, createdAt:new Date().toISOString(), error:"", errorCode:"" });
    persist(); render(); toast("Testnet payment submitted successfully.");
  } catch (error) {
    const failure = getPaymentErrorInfo(error);
    console.warn("Stellar Testnet payment failed", { resultCode: failure.code });
    if (pendingPayment) Object.assign(pendingPayment, { status:"FAILED", txHash:"", error:failure.message, errorCode:failure.code, createdAt:new Date().toISOString() });
    persist(); render(); toast(failure.message);
  } finally { release(); }
}
document.querySelector("#start-sample-demo").addEventListener("click", () => openDashboard(true));
document.querySelector("#open-empty-dashboard").addEventListener("click", () => openDashboard(false));
document.querySelector("#dismiss-demo-banner").addEventListener("click", () => document.querySelector("#demo-banner").classList.add("hidden"));
if (state.demoMode) document.querySelector("#demo-banner").classList.remove("hidden");
document.querySelectorAll("[data-view]").forEach(b => b.addEventListener("click", () => setView(b.dataset.view)));
document.querySelectorAll("[data-goto]").forEach(b => b.addEventListener("click", () => setView(b.dataset.goto)));
document.querySelector("#open-employee-form").addEventListener("click", () => showEmployeeForm());
document.querySelector("#empty-add-employee").addEventListener("click", () => showEmployeeForm());
document.querySelector("#close-employee-form").addEventListener("click", closeEmployeeForm);
document.querySelector("#cancel-employee").addEventListener("click", closeEmployeeForm);
document.querySelector("#employee-search").addEventListener("input", renderEmployees);
document.querySelector("#clear-employee-search").addEventListener("click", () => { const input=document.querySelector("#employee-search"); input.value=""; renderEmployees(); input.focus(); });
document.querySelectorAll("#employee-form input:not([type=hidden])").forEach(input => input.addEventListener("input", () => {
  const error=document.querySelector("#employee-" + input.id.replace("employee-","") + "-error");
  if (error) { error.textContent=""; error.classList.remove("visible"); input.removeAttribute("aria-invalid"); }
}));
document.querySelector("#employee-rows").addEventListener("click", e => {
  const edit = e.target.closest("[data-edit]"); const remove = e.target.closest("[data-delete]");
  if (edit) { const employee=state.employees.find(x=>x.id===edit.dataset.edit); if(employee) showEmployeeForm(employee); }
  if (remove && confirm("Remove this employee from the workspace?")) { state.employees=state.employees.filter(x=>x.id!==remove.dataset.delete); persist(); render(); toast("Employee removed."); }
});
document.querySelector("#employee-form").addEventListener("submit", e => {
  e.preventDefault();
  const id=document.querySelector("#employee-id").value;
  const employee={ id:id||crypto.randomUUID(), name:document.querySelector("#employee-name").value.trim(), email:document.querySelector("#employee-email").value.trim(), role:document.querySelector("#employee-role").value.trim(), salary:Number(document.querySelector("#employee-salary").value), wallet:document.querySelector("#employee-wallet").value.trim().toUpperCase(), active:true };
  const errors=validateEmployee(employee);
  if (Object.keys(errors).length) { showEmployeeErrors(errors); return; }
  clearEmployeeErrors();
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
  const exchangeRate=Number(document.querySelector("#exchange-rate").value);
  if(!Number.isFinite(exchangeRate) || exchangeRate<=0) { toast("Enter a valid NGN-per-asset conversion rate before recording payroll."); document.querySelector("#exchange-rate").focus(); return; }
  const batch={ id:crypto.randomUUID(), period, employeeCount:employees.length, totalNgn:calculatePayroll(employees), assetCode:document.querySelector("#payroll-asset").value, exchangeRate, createdAt:new Date().toISOString(), employeeIds:employees.map(e=>e.id) };
  let pendingPayments;
  try { pendingPayments=createPendingPayments(employees,batch); }
  catch(error) { toast(error.message || "Could not prepare employee payment records."); return; }
  state.batches.push(batch);
  state.payments.push(...pendingPayments);
  persist(); render();
  toast("Payroll batch recorded with pending employee payments. Open Payment history when you're ready to pay.");
});
document.querySelector("#payment-rows").addEventListener("click", e => {
  const button=e.target.closest("button.row-action"); if(!button) return;
  const tr=button.closest("tr"); const index=[...document.querySelectorAll("#payment-rows tr")].indexOf(tr);
  const item=[...state.payments].reverse()[index]; if(!item||!(item.status==="PENDING"||item.status==="FAILED")) return;
  const employee=state.employees.find(x=>x.id===item.employeeId); const batch=state.batches.find(x=>x.id===item.batchId);
  if(employee&&batch) { button.disabled=true; sendTestnetPayment(employee,batch).finally(()=>{ if(button.isConnected) button.disabled=false; }); }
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
document.querySelector("#soroban-preview").addEventListener("click", previewLatestSorobanBatch);
document.querySelector("#soroban-authorize").addEventListener("click", authorizeLatestSorobanBatch);
document.querySelector("#settings-connect").addEventListener("click", connectWallet);
document.querySelector("#clear-local-data").addEventListener("click", () => {
  if(!confirm("This permanently clears employees, payroll batches, payment records and settings stored in this browser. Continue?")) return;
  localStorage.removeItem(STORAGE_KEY); location.reload();
});
document.querySelector("#export-history").addEventListener("click", () => {
  const rows=[["Date","Employee","Amount","Asset","Status","Transaction hash"],...state.payments.map(p=>[p.createdAt,p.employeeName||p.label,p.amount,p.assetCode,p.status,p.txHash||""])];
  const csv=toCsv(rows);
  const url=URL.createObjectURL(new Blob([csv],{type:"text/csv"})); const a=document.createElement("a"); a.href=url; a.download="wagebridge-payment-history.csv"; a.click(); URL.revokeObjectURL(url);
});
document.querySelector("#payroll-period").value=new Date().toISOString().slice(0,7);
render();
setInterval(updateGreeting, 60_000);
