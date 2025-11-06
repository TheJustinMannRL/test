document.addEventListener("DOMContentLoaded", () => {

    const userDataString = sessionStorage.getItem("studyBuddyUser");
    if (!userDataString) {
        alert("You must be logged in to view this page.");
        window.location.href = "homepage.html";
        return;
    }

    const userData = JSON.parse(userDataString);
    const refNo = userData.refNo;

    const tutorLink = document.getElementById("tutor-link");
    const bookSessionLink = document.querySelector('a[href="Booking.html"]');

    if (userData.role === 1) { 
        tutorLink.style.display = "inline-block";
        if (bookSessionLink) {
            bookSessionLink.style.display = "none";
        }
    } else { 
        tutorLink.style.display = "none";
        if (bookSessionLink) {
            bookSessionLink.style.display = "inline-block";
        }
    }
    
    document.getElementById("logout-btn").addEventListener("click", () => {
        sessionStorage.clear();
        window.location.href = "homepage.html";
    });

    const bookingsList = document.getElementById("bookings-list");
    const loadingMessage = document.getElementById("loading-message");
    const bookingsTitle = document.getElementById("bookings-title");

    function formatFullDate(dateTimeString) {
        const dateObj = new Date(dateTimeString);
        return dateObj.toLocaleDateString('en-US', {
            weekday: 'long',
            year: 'numeric',
            month: 'long',
            day: 'numeric'
        });
    }

    function formatTimeRange(dateTimeString) {
        const dateObj = new Date(dateTimeString);
        const startHour = dateObj.getUTCHours();
        const endHour = startHour + 1;

        const startFormatted = startHour === 0 ? '12:00 AM' :
                              startHour < 12 ? `${startHour}:00 AM` :
                              startHour === 12 ? '12:00 PM' :
                              `${startHour - 12}:00 PM`;

        const endFormatted = endHour === 0 ? '12:00 AM' :
                            endHour < 12 ? `${endHour}:00 AM` :
                            endHour === 12 ? '12:00 PM' :
                            endHour === 24 ? '12:00 AM' :
                            `${endHour - 12}:00 PM`;

        return `${startFormatted} - ${endFormatted}`;
    }

    async function loadBookings() {
        try {
            const response = await fetch(`http://localhost:3000/api/my-bookings?refNo=${refNo}`);
            if (!response.ok) {
                const err = await response.json();
                throw new Error(err.message);
            }

            const result = await response.json();
            displayBookings(result.bookings, result.isTutor);

        } catch (error) {
            console.error("Error loading bookings:", error);
            loadingMessage.textContent = `Error: ${error.message}`;
        }
    }

    async function cancelBooking(bookingNo, cancelReason, cardElement) {
        try {
            const response = await fetch(`http://localhost:3000/api/cancel-booking`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    bookingNo: bookingNo,
                    refNo: refNo
                })
            });

            const result = await response.json();

            if (result.success) {
                alert("Booking cancelled successfully!");
                cardElement.style.transition = 'opacity 0.5s ease';
                cardElement.style.opacity = '0';
                setTimeout(() => {
                    cardElement.remove();
                    if (bookingsList.children.length === 0) {
                         loadingMessage.textContent = "You have no upcoming appointments.";
                         bookingsList.appendChild(loadingMessage);
                    }
                }, 500);
            } else {
                throw new Error(result.message);
            }

        } catch (error) {
            console.error("Error cancelling booking:", error);
            alert(`Error: ${error.message}`);
        }
    }

    function displayBookings(bookings, isTutor) {
        bookingsList.innerHTML = '';
        
        if (bookings.length === 0) {
            bookingsTitle.textContent = "No Upcoming Appointments";
            loadingMessage.textContent = "You have no upcoming appointments.";
            bookingsList.appendChild(loadingMessage);
            return;
        }

        bookingsTitle.textContent = "My Upcoming Appointments";
        
        bookings.forEach(booking => {
            const card = document.createElement('div');
            card.className = 'booking-card';

            const withLabel = isTutor ? "Student" : "Tutor";
            const withName = isTutor ? 
                `${booking.StudentFirstName} ${booking.StudentLastName}` : 
                `${booking.TutorFirstName} ${booking.TutorLastName}`;

            card.innerHTML = `
                <div class="booking-card-header">
                    <span class="booking-course">${booking.ClassNo} - ${booking.ClassName}</span>
                    <span class="booking-date">${formatFullDate(booking.TimeSlot)}</span>
                </div>
                <div class="booking-card-body">
                    <div class="booking-time">${formatTimeRange(booking.TimeSlot)}</div>
                    <div class="booking-with">
                        <strong>${withLabel}:</strong> ${withName}
                    </div>
                </div>
                <div class="booking-card-actions">
                    <button class="cancel-btn" data-booking-no="${booking.BookingNo}">
                        Cancel Appointment
                    </button>
                </div>
            `;
            
            card.querySelector('.cancel-btn').addEventListener('click', function() {
                const bookingNo = this.dataset.bookingNo;
                const reason = prompt("Please provide a reason for cancellation (optional):");
                
                if (reason !== null) { 
                    if (confirm("Are you sure you want to cancel this appointment?")) {
                        cancelBooking(bookingNo, reason, card);
                    }
                }
            });

            bookingsList.appendChild(card);
        });
    }

    loadBookings();
});