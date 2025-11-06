/**
 * Displays a temporary, styled message on the page.
 * This function self-contains all necessary styles.
 * @param {string} text - The message to display.
 * @param {boolean} isError - True for an error style (red), false for success (green).
 * @param {HTMLElement} [referenceElement=null] - The element to insert the message before (e.g., the button).
 */
function showStyledMessage(text, isError = true, referenceElement = null) {
    // 1. Create the message element
    const messageEl = document.createElement('p');
    messageEl.textContent = text;
    
    // 2. Apply base styles (from your .message class)
    messageEl.style.fontSize = '14.5px';
    messageEl.style.textAlign = 'center';
    messageEl.style.padding = '10px';
    messageEl.style.borderRadius = '6px';
    messageEl.style.fontWeight = '500';
    messageEl.style.lineHeight = '1.4';
    messageEl.style.width = '100%';
    messageEl.style.marginBottom = '15px'; // Add space
    
    // 3. Apply error or success styles (from .error-message / .success-message)
    if (isError) {
        messageEl.style.color = '#721c24';
        messageEl.style.backgroundColor = '#f8d7da';
        messageEl.style.border = '1px solid #f5c6cb';
    } else {
        messageEl.style.color = '#155724';
        messageEl.style.backgroundColor = '#d4edda';
        messageEl.style.border = '1px solid #c3e6cb';
    }
    
    // 4. Set up animations
    messageEl.style.opacity = '0';
    messageEl.style.transition = 'opacity 0.4s ease';

    // 5. Find where to inject it
    let container;
    if (referenceElement) {
        // Insert *before* the reference element (e.g., the button)
        container = referenceElement.parentNode;
        container.insertBefore(messageEl, referenceElement);
    } else {
        // Fallback: inject at the top of the <main> element
        container = document.querySelector('main');
        container.insertBefore(messageEl, container.firstChild);
    }
    
    // Fade in
    setTimeout(() => { messageEl.style.opacity = '1'; }, 0);

    // 6. Scroll into view
    messageEl.scrollIntoView({ behavior: 'smooth', block: 'center' });

    // 7. Remove the message after a delay
    setTimeout(() => {
        messageEl.style.opacity = '0';
        setTimeout(() => {
            if (messageEl.parentNode) {
                messageEl.parentNode.removeChild(messageEl);
            }
        }, 400); // Wait for fade-out
    }, 4000); // Show for 4 seconds
}

function setupNavigation() {
    const userDataString = sessionStorage.getItem("studyBuddyUser");
    if (!userDataString) {
        alert("You must be logged in to view this page.");
        window.location.href = "homepage.html"; // UPDATED
        return;
    }

    const userData = JSON.parse(userDataString);

    if (userData.role === 1) {
        alert("Tutors cannot book appointments. Redirecting to your availability page.");
        window.location.href = "Availability.html";
        return;
    }
    
    document.getElementById("logout-btn").addEventListener("click", () => {
        sessionStorage.clear();
        window.location.href = "homepage.html"; 
    });
}

setupNavigation();

function formatTimeDisplay(timeSlot) {
    const [start, end] = timeSlot.split('-');
    
    const startHour = parseInt(start.split(':')[0]);
    const startFormatted = startHour === 0 ? '12:00 AM' :
                          startHour < 12 ? `${startHour}:00 AM` :
                          startHour === 12 ? '12:00 PM' :
                          `${startHour - 12}:00 PM`;
    
    const endHour = parseInt(end.split(':')[0]);
    const endFormatted = endHour === 0 ? '12:00 AM' :
                        endHour < 12 ? `${endHour}:00 AM` :
                        endHour === 12 ? '12:00 PM' :
                        `${endHour - 12}:00 PM`;
    
    return `${startFormatted} - ${endFormatted}`;
}