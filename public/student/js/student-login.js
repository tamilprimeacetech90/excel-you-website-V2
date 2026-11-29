// =========================
// EXCEL YOU
// STUDENT LOGIN JS
// =========================


document.addEventListener("DOMContentLoaded", () => {

    // =========================
    // ELEMENTS
    // =========================

    const loginForm =
        document.getElementById(
            "loginForm"
        );

    const errorBox =
        document.getElementById(
            "errorBox"
        );

    const loginBtn =
        document.querySelector(
            ".login-btn"
        );

    const themeBtn =
        document.getElementById(
            "themeBtn"
        );
 


// =========================
// EMAIL EXISTS ERROR
// =========================

const params = new URLSearchParams(window.location.search);

if (params.get("error") === "email_exists") {

    localStorage.removeItem("studentLoggedIn");
    localStorage.removeItem("student");

    if (errorBox) {
        errorBox.textContent =
            "This email is already registered. Please login.";

        errorBox.style.display = "block";
    }

    window.history.replaceState(
        {},
        document.title,
        "/student-login.html"
    );
}

// =========================
// ACCOUNT NOT REGISTERED ERROR
// =========================

if (params.get("error") === "register_required") {

    if (errorBox) {
        errorBox.textContent =
            "This account is not registered yet. Please sign up first.";

        errorBox.style.display = "block";
        errorBox.classList.add("show");
    }

    window.history.replaceState(
        {},
        document.title,
        "/student-login.html"
    );
}
// =========================
// AUTO REDIRECT
// =========================

const hasError =
    params.get("error");

if (!hasError) {

    const loggedIn =
        localStorage.getItem("studentLoggedIn");

    const student =
        localStorage.getItem("student");

    if (
        loggedIn === "true" &&
        student
    ) {

        window.location.href = "/student";
        return;

    }

}

// =========================
// ERROR NOTIFICATION
// =========================

let errorTimeout;

function showError(message) {

    if (!errorBox) return;

    clearTimeout(errorTimeout);

    errorBox.textContent = message;
    errorBox.style.display = "block";

    requestAnimationFrame(() => {
        errorBox.classList.add("show");
    });

    errorTimeout = setTimeout(() => {
        hideError();
    }, 5000);
}

function hideError() {

    if (!errorBox) return;

    clearTimeout(errorTimeout);

    errorBox.classList.remove("show");

    setTimeout(() => {

        if (!errorBox.classList.contains("show")) {
            errorBox.style.display = "none";
        }

    }, 300);
}

    // =========================
    // LOADING BUTTON
    // =========================

    function setLoading(state) {

        if (!loginBtn) return;

        if (state) {

            loginBtn.disabled =
                true;

            loginBtn.innerHTML =
                "⏳ Logging In...";

        } else {

            loginBtn.disabled =
                false;

            loginBtn.innerHTML =
                "🚀 Login";
        }
    }

    // =========================
    // LOGIN FORM
    // =========================

    if (loginForm) {

        loginForm.addEventListener(
            "submit",
            async (e) => {

                e.preventDefault();

                hideError();

                const email =
                    document
                    .getElementById(
                        "email"
                    )
                    ?.value
                    .trim();

                const password =
                    document
                    .getElementById(
                        "password"
                    )
                    ?.value
                    .trim();

                if (!email || !password) {

                    showError(
                        "Please fill all fields."
                    );

                    return;
                }

                try {

                    setLoading(true);

               const response =
                    await fetch(
                    "/api/student/login",
                 {
                     method: "POST",

                    headers: {
                     "Content-Type":
                       "application/json"
                  },

                  body: JSON.stringify({
                   email,
                  password
                  })
                  }
                  );

                  const data =
                    await response.json();

                   console.log(
                     "LOGIN RESPONSE:",
                        data
                     );



                if(data.success){

    console.log(
        "Student Object:",
        data.student
    );

    localStorage.setItem(
        "studentLoggedIn",
        "true"
    );

    localStorage.setItem(
        "student",
        JSON.stringify({
            name:
                data.student?.name ||
                data.student?.username ||
                "Student",

            rank:
                data.student?.rank ||
                "Beginner",

            xp:
                data.student?.xp ||
                0,

            level:
                data.student?.level ||
                1,

            streak:
                data.student?.streak ||
                0,

            avatar:
                data.student?.avatar ||
               "/assets/avatars/male-beginner.png"
        })
    );

    window.location.href =
        "/student";
}

                     else {

                        showError(
                            data.message ||
                            "Invalid email or password."
                        );
                    }

                } catch (error) {

                    console.error(error);

                    showError(
                        "Server error. Please try again."
                    );

                } finally {

                    setLoading(false);
                }
            }
        );
    }

 // =========================
// THEME TOGGLE
// =========================

if (themeBtn) {

    const logo =
        document.getElementById(
            "siteLogo"
        );
     const loginBoxLogo =
         document.getElementById(
             "loginBoxLogo"
        );

    // LOAD SAVED THEME

const savedTheme =
    localStorage.getItem(
        "theme"
    ) || "dark";

document.body.setAttribute(
    "data-theme",
    savedTheme
);

// LOAD CORRECT LOGOS

if(savedTheme === "light"){

    if(logo){
        logo.src =
            "/assets/logo/full-logo.png";
    }

    if(loginBoxLogo){
        loginBoxLogo.src =
            "/assets/logo/full-logo.png";
    }
}

else{

    if(logo){
        logo.src =
            "/assets/logo/full-logo-white.png";
    }

    if(loginBoxLogo){
        loginBoxLogo.src =
            "/assets/logo/full-logo-white.png";
    }
if(savedTheme === "light"){

    themeBtn.innerHTML = "☀️";

}
else{

    themeBtn.innerHTML = "🌙";

}

}
    // TOGGLE THEME

    themeBtn.addEventListener(
        "click",
        () => {

            const currentTheme =
                document.body.getAttribute(
                    "data-theme"
                );

            const newTheme =
                currentTheme === "dark"
                    ? "light"
                    : "dark";

            document.body.setAttribute(
                "data-theme",
                newTheme
            );

            localStorage.setItem(
                "theme",
                newTheme
            );

            // CHANGE LOGO

          if (newTheme === "light") {

    themeBtn.innerHTML =
        "☀️";

    if (logo) {
        logo.src =
            "/assets/logo/full-logo.png";
    }

    if (loginBoxLogo) {
        loginBoxLogo.src =
            "/assets/logo/full-logo.png";
    }

} else {

    themeBtn.innerHTML =
        "🌙";

    if (logo) {

        logo.src =
            "/assets/logo/full-logo-white.png";
    }

    if (loginBoxLogo) {
        loginBoxLogo.src =
            "/assets/logo/full-logo-white.png";
    }

}
        }
    );
}


});