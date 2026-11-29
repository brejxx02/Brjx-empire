// ======================================
// BRJ EMPIRE - AUTHENTICATION SYSTEM
// SECURE SIGNUP REFERRAL + MEMBER ID
// ======================================

function getSupabase() {
    return window.brjSupabase || window.supabaseClient || null;
}

const PENDING_REFERRAL_KEY = "brj_pending_referral";

// ======================================
// DASHBOARD REDIRECT
// ======================================

function goToDashboard() {
    window.location.href = "dashboard.html";
}

// ======================================
// MESSAGE
// ======================================

function showMessage(text) {

    const msg = document.getElementById("message");

    if (!msg) return;

    msg.innerText = text;
    msg.style.display = "block";
}

// ======================================
// REFERRAL CODE
// ======================================

function getReferralCodeFromURL() {

    const params = new URLSearchParams(
        window.location.search
    );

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
}

// ======================================
// REFERRAL STORAGE
// ======================================

function savePendingReferral(code) {

    if (!code) return;

    localStorage.setItem(
        PENDING_REFERRAL_KEY,
        code.toUpperCase().trim()
    );
}

function getPendingReferral() {

    return localStorage.getItem(
        PENDING_REFERRAL_KEY
    );
}

function clearPendingReferral() {

    localStorage.removeItem(
        PENDING_REFERRAL_KEY
    );
}

// ======================================
// OFFICIAL MEMBER ID
// ======================================

async function getMemberID(userId) {

    const supabase = getSupabase();

    if (!supabase || !userId) return null;

    try {

        const { data, error } = await supabase
            .from("brj_member_ids")
            .select("member_id")
            .eq("user_id", userId)
            .maybeSingle();

        if (error) throw error;

        return data
            ? String(data.member_id)
            : null;

    } catch (error) {

        console.error("Member ID error:", error);

        return null;
    }
}

// ======================================
// SHOW LOGIN
// ======================================

function showLogin() {

    document.getElementById("loginForm")
        .classList.remove("hidden");

    document.getElementById("registerForm")
        .classList.add("hidden");

    document.getElementById("loginTab")
        .classList.add("active");

    document.getElementById("registerTab")
        .classList.remove("active");

    document.getElementById("message").style.display = "none";
}

// ======================================
// SHOW REGISTER
// ======================================

function showRegister() {

    document.getElementById("registerForm")
        .classList.remove("hidden");

    document.getElementById("loginForm")
        .classList.add("hidden");

    document.getElementById("registerTab")
        .classList.add("active");

    document.getElementById("loginTab")
        .classList.remove("active");

    document.getElementById("message").style.display = "none";
}

// ======================================
// REGISTER USER
// ======================================

async function register(event) {

    event.preventDefault();

    const supabase = getSupabase();

    if (!supabase) {

        showMessage("Database connection failed. Please refresh.");

        return;
    }

    const name = document.getElementById("fullName")
        .value.trim();

    const mobile = document.getElementById("mobile")
        .value.trim();

    const email = document.getElementById("registerEmail")
        .value.trim();

    const password = document.getElementById("registerPassword")
        .value;

    const confirmPassword = document.getElementById("confirmPassword")
        .value;

    if (password !== confirmPassword) {

        showMessage("Passwords do not match.");

        return;
    }

    if (!/^[0-9]{10}$/.test(mobile)) {

        showMessage("Enter a valid 10 digit mobile number.");

        return;
    }

    // Capture the referral code.
    const referralCode =
        getReferralCodeFromURL() || getPendingReferral();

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

                    mobile: mobile,

                    referral_code: referralCode || null

                }

            }

        });

        if (error) throw error;

        if (!data.user) {

            throw new Error(
                "Account creation could not be confirmed."
            );

        }

        // Referral is now submitted with signup.
        // Database trigger handles the relationship.
        clearPendingReferral();

        const form = document.querySelector(
            "#registerForm form"
        );

        if (form) form.reset();

        if (data.session) {

            const memberID = await getMemberID(data.user.id);

            if (referralCode) {

                showMessage(
                    "Registration successful! Referral submitted. Member ID: " +
                    (memberID || "Being assigned")
                );

            } else {

                showMessage(
                    "Registration successful! Member ID: " +
                    (memberID || "Being assigned")
                );

            }

            setTimeout(goToDashboard, 2500);

        } else {

            showMessage(
                referralCode
                    ? "Account created! Verify your email. Your referral has been submitted."
                    : "Account created! Please verify your email, then sign in."
            );

        }

    } catch (error) {

        console.error("Registration error:", error);

        showMessage(
            error.message || "Registration failed."
        );

    } finally {

        if (button) {

            button.disabled = false;
            button.innerText = "CREATE ACCOUNT";

        }

    }
}

// ======================================
// LOGIN USER
// ======================================

async function login(event) {

    event.preventDefault();

    const supabase = getSupabase();

    if (!supabase) {

        showMessage("Database connection failed. Please refresh.");

        return;
    }

    const email = document.getElementById("loginEmail")
        .value.trim();

    const password = document.getElementById("loginPassword")
        .value;

    const button = event.submitter;

    if (button) {

        button.disabled = true;
        button.innerText = "SIGNING IN...";

    }

    try {

        const { data, error } =
            await supabase.auth.signInWithPassword({

                email: email,
                password: password

            });

        if (error) throw error;

        // Existing login must never attach a new sponsor.
        clearPendingReferral();

        const memberID = await getMemberID(data.user.id);

        showMessage(

            memberID
                ? "Login successful! Your Member ID: " + memberID
                : "Login successful! Opening your account..."

        );

        console.log("BRJ login successful.");
        console.log("Official Member ID:", memberID);

        setTimeout(goToDashboard, 1800);

    } catch (error) {

        console.error("Login error:", error);

        showMessage(
            error.message || "Login failed."
        );

    } finally {

        if (button) {

            button.disabled = false;
            button.innerText = "SIGN IN";

        }

    }
}

// ======================================
// CHECK EXISTING SESSION
// ======================================

async function checkSession() {

    const supabase = getSupabase();

    if (!supabase) {

        console.error("Supabase client not initialized.");

        return;
    }

    try {

        const { data, error } =
            await supabase.auth.getSession();

        if (error) throw error;

        if (data.session) {

            // Never process a referral for an existing session.
            clearPendingReferral();

            const memberID = await getMemberID(
                data.session.user.id
            );

            console.log("BRJ session active.");
            console.log("Official Member ID:", memberID);

        }

    } catch (error) {

        console.error(
            "Session error:",
            error.message
        );

    }

}

// ======================================
// INITIALIZE
// ======================================

document.addEventListener("DOMContentLoaded", function () {

    const referralCode = getReferralCodeFromURL();

    if (referralCode) {

        savePendingReferral(referralCode);

        showRegister();

        showMessage(
            "Referral code detected: " + referralCode
        );

    }

    checkSession();

});
