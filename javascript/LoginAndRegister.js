function showForm(formId) {
    document.querySelectorAll(".form-box").forEach(form => form.classList.remove("active"));
    document.getElementById(formId).classList.add("active");
}

document.addEventListener("DOMContentLoaded", () => {

    const loginMessageContainer = document.getElementById("login-message-container");
    const registerMessageContainer = document.getElementById("register-message-container");

    function showMessage(container, text, isError = true) {
        container.innerHTML = '';
        const p = document.createElement('p');
        p.textContent = text;
        p.className = isError ? 'message error-message' : 'message success-message';
        container.appendChild(p);
    }

    const hash = window.location.hash;
    if (hash === "#register") {
        showForm("register-form");
    } else {
        showForm("login-form");
    }

    const loginForm = document.getElementById("login-form").querySelector("form");
    const registerForm = document.getElementById("register-form").querySelector("form");

    const roleSelect = document.getElementById("role-select");
    const classSelectGroup = document.getElementById("class-select-group");
    const classSelectInput = classSelectGroup.querySelector("select");

    roleSelect.addEventListener("change", () => {
        if (roleSelect.value === "Admin") {
            classSelectGroup.style.display = "block";
            classSelectInput.required = true;
        } else {
            classSelectGroup.style.display = "none";
            classSelectInput.required = false;
        }
    });

    registerForm.addEventListener("submit", async (e) => {
        e.preventDefault(); 
        registerMessageContainer.innerHTML = ''; 
        
        const inputs = e.target.elements;
        const formData = {
            FirstName: inputs["FirstName"].value,
            Surname: inputs["Surname"].value,
            "Sam ID": inputs["Sam ID"].value,
            password: inputs["password"].value,
            Role: inputs["Role"].value,
            ClassNo: inputs["ClassNo"].value 
        };

        try {
            const response = await fetch("http://localhost:3000/api/register", {
                method: "POST",
                headers: {
                    "Content-Type": "application/json"
                },
                body: JSON.stringify(formData)
            });

            const result = await response.json();

            if (result.success) {
                showMessage(registerMessageContainer, "Registration successful! Please log in.", false);
        
            } else {

                showMessage(registerMessageContainer, result.message, true);
            }

        } catch (error) {
            console.error("Registration error:", error);
            showMessage(registerMessageContainer, "Could not connect to the server. Please try again later.", true);
        }
    });

    loginForm.addEventListener("submit", async (e) => {
        e.preventDefault(); 
        loginMessageContainer.innerHTML = ''; 

        const inputs = e.target.elements;
        const formData = {
            "Sam ID": inputs["Sam ID"].value,
            password: inputs["password"].value
        };

        try {
            const response = await fetch("http://localhost:3000/api/login", {
                method: "POST",
                headers: {
                    "Content-Type": "application/json"
                },
                body: JSON.stringify(formData)
            });

            const result = await response.json();

            if (result.success) {
                
                sessionStorage.setItem("studyBuddyUser", JSON.stringify({
                    samId: formData["Sam ID"],
                    firstName: result.firstName,
                    refNo: result.refNo,
                    role: result.role 
                }));

                if (result.role === 1) {
                    window.location.href = "Availability.html"; 
                } else {
                    window.location.href = "Booking.html"; 
                }

            } else {
                showMessage(loginMessageContainer, result.message, true);
            }

        } catch (error) {
            console.error("Login error:", error);
            showMessage(loginMessageContainer, "Could not connect to the server. Please try again later.", true);
        }
    });
});

