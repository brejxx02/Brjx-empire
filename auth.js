// ======================================
// BRJ EMPIRE \- AUTHENTICATION SYSTEM
// SECURE REFERRAL \+ AUTOMATIC MEMBER ID
// ======================================

function getSupabase&#40;&#41; \{
return window\.brjSupabase \|\| window\.supabaseClient \|\| null;
\}

const PENDING\_REFERRAL\_KEY = “brj\_pending\_referral”;

// ======================================
// DASHBOARD REDIRECT
// ======================================

function goToDashboard&#40;&#41; \{
window\.location\.href = “dashboard\.html”;
\}

// ======================================
// SHOW MESSAGE
// ======================================

function showMessage&#40;text&#41; \{
const msg = document\.getElementById&#40;“message”&#41;;
if &#40;\!msg&#41; return;

```
msg.innerText = text;
msg.style.display = "block";
```

\}

// ======================================
// REFERRAL CODE CAPTURE
// Supports ?ref=, ?referral=,
// ?referral\_code= and ?sponsor=
// ======================================

function getReferralCodeFromURL&#40;&#41; \{

```
const params = new URLSearchParams(window.location.search);

const keys = [
    "ref",
    "referral",
    "referral_code",
    "sponsor",
    "sponsor_code"
];

for (const key of keys) {
    const value = params.get(key);

    if (value && value.trim()) {
        return value.trim().toUpperCase();
    }
}

return null;
```

\}

function savePendingReferral&#40;code&#41; \{

```
if (!code) return;

try {
    localStorage.setItem(
        PENDING_REFERRAL_KEY,
        code.toUpperCase().trim()
    );
} catch (error) {
    console.error("Referral storage error:", error);
}
```

\}

function getPendingReferral&#40;&#41; \{

```
try {
    return localStorage.getItem(PENDING_REFERRAL_KEY);
} catch (error) {
    console.error("Referral read error:", error);
    return null;
}
```

\}

function clearPendingReferral&#40;&#41; \{

```
try {
    localStorage.removeItem(PENDING_REFERRAL_KEY);
} catch (error) {
    console.error("Referral clear error:", error);
}
```

\}

// ======================================
// PROCESS REFERRAL THROUGH SECURE RPC
// ======================================

async function processPendingReferral&#40;supabase&#41; \{

```
const referralCode = getPendingReferral();

if (!referralCode) {
    return {
        success: true,
        skipped: true
    };
}

const { data, error } = await supabase.rpc(
    "brj_register_referral",
    {
        p_referral_code: referralCode
    }
);

if (error) {
    console.error("Referral RPC error:", error);

    return {
        success: false,
        message: error.message
    };
}

if (!data || data.success !== true) {

    return {
        success: false,
        message: data?.message || "Referral could not be recorded."
    };
}

clearPendingReferral();

console.log("BRJ referral successfully recorded.");

return {
    success: true,
    message: data.message
};
```

\}

// ======================================
// RETRY REFERRAL IF PROFILE IS NOT READY
// ======================================

async function processReferralWithRetry&#40;supabase&#41; \{

```
let result;

for (let attempt = 1; attempt <= 4; attempt++) {

    result = await processPendingReferral(supabase);

    if (result.success) {
        return result;
    }

    const errorText = (result.message || "").toLowerCase();

    const retryable =
        errorText.includes("profile is not ready") ||
        errorText.includes("not found") ||
        errorText.includes("temporarily");

    if (!retryable || attempt === 4) {
        break;
    }

    await new Promise(resolve => setTimeout(resolve, 1200));
}

return result;
```

\}

// ======================================
// GET OFFICIAL MEMBER ID
// ======================================

async function getMemberID&#40;userId&#41; \{

```
const supabase = getSupabase();

if (!supabase || !userId) {
    return null;
}

try {

    const { data, error } = await supabase
        .from("brj_member_ids")
        .select("member_id")
        .eq("user_id", userId)
        .maybeSingle();

    if (error) {
        console.error("Member ID error:", error);
        return null;
    }

    return data ? String(data.member_id) : null;

} catch (error) {

    console.error("Member ID fetch failed:", error);

    return null;
}
```

\}

// ======================================
// SHOW LOGIN
// ======================================

function showLogin&#40;&#41; \{

```
document.getElementById("loginForm").classList.remove("hidden");
document.getElementById("registerForm").classList.add("hidden");

document.getElementById("loginTab").classList.add("active");
document.getElementById("registerTab").classList.remove("active");

document.getElementById("message").style.display = "none";
```

\}

// ======================================
// SHOW REGISTER
// ======================================

function showRegister&#40;&#41; \{

```
document.getElementById("registerForm").classList.remove("hidden");
document.getElementById("loginForm").classList.add("hidden");

document.getElementById("registerTab").classList.add("active");
document.getElementById("loginTab").classList.remove("active");

document.getElementById("message").style.display = "none";
```

\}

// ======================================
// REGISTER USER
// ======================================

async function register&#40;event&#41; \{

```
event.preventDefault();

const supabase = getSupabase();

if (!supabase) {
    showMessage("Database connection failed. Please refresh.");
    return;
}

const name = document.getElementById("fullName").value.trim();
const mobile = document.getElementById("mobile").value.trim();
const email = document.getElementById("registerEmail").value.trim();
const password = document.getElementById("registerPassword").value;
const confirmPassword = document.getElementById("confirmPassword").value;

if (password !== confirmPassword) {
    showMessage("Passwords do not match.");
    return;
}

if (!/^[0-9]{10}$/.test(mobile)) {
    showMessage("Enter a valid 10 digit mobile number.");
    return;
}

const referralCode = getPendingReferral();

const button = event.submitter;

if (button) {
    button.disabled = true;
    button.innerText = "CREATING ACCOUNT...";
}

try {

    const { data, error } = await supabase.auth.signUp({

        email: email,
        password: password,

        options: {
            data: {
                full_name: name,
                mobile: mobile
            }
        }

    });

    if (error) throw error;

    if (!data.user) {
        throw new Error("Account creation could not be confirmed.");
    }

    // ======================================
    // EMAIL VERIFICATION REQUIRED
    // ======================================

    if (!data.session) {

        showMessage(
            referralCode
                ? "Account created! Verify your email, then sign in. Your referral code is saved."
                : "Registration successful! Please verify your email, then sign in."
        );

        const form = document.querySelector("#registerForm form");

        if (form) form.reset();

        return;
    }

    // ======================================
    // AUTHENTICATED REGISTRATION
    // ======================================

    showMessage("Account created! Setting up your BRJ account...");

    if (referralCode) {

        const referralResult =
            await processReferralWithRetry(supabase);

        if (!referralResult.success) {

            console.error(
                "Referral setup needs attention:",
                referralResult.message
            );

            showMessage(
                "Account created. Referral setup needs attention: " +
                referralResult.message
            );

            return;
        }
    }

    const memberID = await getMemberID(data.user.id);

    if (memberID) {

        showMessage(
            "Registration Successful! Your BRJ Member ID: " + memberID
        );

    } else {

        showMessage(
            "Account created successfully. Your Member ID will be available after database verification."
        );

    }

    const registerFormElement =
        document.querySelector("#registerForm form");

    if (registerFormElement) {
        registerFormElement.reset();
    }

    setTimeout(goToDashboard, 2500);

} catch (error) {

    console.error("Registration error:", error);

    showMessage(error.message || "Registration failed.");

} finally {

    if (button) {
        button.disabled = false;
        button.innerText = "CREATE ACCOUNT";
    }

}
```

\}

// ======================================
// LOGIN USER
// ======================================

async function login&#40;event&#41; \{

```
event.preventDefault();

const supabase = getSupabase();

if (!supabase) {
    showMessage("Database connection failed. Please refresh.");
    return;
}

const email = document.getElementById("loginEmail").value.trim();
const password = document.getElementById("loginPassword").value;

const button = event.submitter;

if (button) {
    button.disabled = true;
    button.innerText = "SIGNING IN...";
}

try {

    const { data, error } = await supabase.auth.signInWithPassword({

        email: email,
        password: password

    });

    if (error) throw error;

    // ======================================
    // PROCESS SAVED REFERRAL
    // ======================================

    const referralResult =
        await processReferralWithRetry(supabase);

    if (!referralResult.success) {

        console.error(
            "Pending referral error:",
            referralResult.message
        );

        showMessage(
            "Login successful. Referral setup needs attention: " +
            referralResult.message
        );

        return;
    }

    // ======================================
    // MEMBER ID
    // ======================================

    const memberID = await getMemberID(data.user.id);

    if (memberID) {

        showMessage(
            "Login successful! Your Member ID: " + memberID
        );

    } else {

        showMessage(
            "Login successful! Opening your account..."
        );

    }

    console.log("Login successful:", data.user);
    console.log("BRJ Member ID:", memberID);

    setTimeout(goToDashboard, 1800);

} catch (error) {

    console.error("Login error:", error);

    showMessage(error.message || "Login failed.");

} finally {

    if (button) {
        button.disabled = false;
        button.innerText = "SIGN IN";
    }

}
```

\}

// ======================================
// CHECK EXISTING SESSION
// ======================================

async function checkSession&#40;&#41; \{

```
const supabase = getSupabase();

if (!supabase) {
    console.error("Supabase client not initialized.");
    return;
}

try {

    const { data, error } = await supabase.auth.getSession();

    if (error) throw error;

    if (data.session) {

        console.log("BRJ EMPIRE: User session active.");

        const referralResult =
            await processReferralWithRetry(supabase);

        if (!referralResult.success) {
            console.error(
                "Pending referral needs attention:",
                referralResult.message
            );
        }

        const memberID = await getMemberID(
            data.session.user.id
        );

        console.log("BRJ Member ID:", memberID);

    }

} catch (error) {

    console.error("Session error:", error.message);

}
```

\}

// ======================================
// INITIALIZE
// ======================================

document\.addEventListener&#40;“DOMContentLoaded”, function &#40;&#41; \{

```
const referralCode = getReferralCodeFromURL();

if (referralCode) {

    savePendingReferral(referralCode);

    showRegister();

    showMessage(
        "Referral code detected: " + referralCode
    );

}

checkSession();
```

\}&#41;;
