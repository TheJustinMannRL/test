const summaryCourse = document.getElementById('summary-course');
const summaryDate = document.getElementById('summary-date');
const summaryTime = document.getElementById('summary-time');
const summaryCount = document.getElementById('summary-count');
const backBtn = document.getElementById('back-btn');
const tutorList = document.getElementById('tutor-list');
const confirmationSection = document.getElementById('confirmation-section');
const selectedTutorName = document.getElementById('selected-tutor-name');
const confirmCourse = document.getElementById('confirm-course');
const confirmDate = document.getElementById('confirm-date');
const confirmTime = document.getElementById('confirm-time');
const confirmTutor = document.getElementById('confirm-tutor');
const changeTutorBtn = document.getElementById('change-tutor-btn');
const confirmBookingBtn = document.getElementById('confirm-booking-btn');

function loadBookingData() {
    const bookingDataString = sessionStorage.getItem('bookingData');
    if (!bookingDataString) {
        alert('No booking data found. Please start from the session selection page.');
        window.location.href = 'Booking.html';
        return null;
    }
    const bookingData = JSON.parse(bookingDataString);
    return bookingData;
}

function displayBookingSummary(bookingData) {
    summaryCourse.textContent = bookingData.course;
    
    const dateObj = new Date(bookingData.date + 'T00:00:00');
    const dateFormatted = dateObj.toLocaleDateString('en-US', {
        weekday: 'long',
        year: 'numeric',
        month: 'long',
        day: 'numeric'
    });
    summaryDate.textContent = dateFormatted;
    summaryTime.textContent = formatTimeDisplay(bookingData.time);
    summaryCount.textContent = `${bookingData.tutorCount} tutor(s)`;
}

async function getAvailableTutors(bookingData) {
    try {
        const response = await fetch('http://localhost:3000/api/get-tutors', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
                course: bookingData.course,
                date: bookingData.date,
                time: bookingData.time
            })
        });

        if (!response.ok) {
            const errorResult = await response.json();
            throw new Error(errorResult.message || 'Server error');
        }

        const result = await response.json();
        
        if (result.success) {
            return result.tutors;
        } else {
            throw new Error(result.message);
        }

    } catch (error) {
        console.error('Error getting tutors:', error);
        alert('Could not fetch tutor list: ' + error.message);
        return [];
    }
}

function getTutorInitial(name) {
    return name.charAt(0).toUpperCase();
}

function createTutorCard(tutor) {
    const card = document.createElement('div');
    card.className = 'tutor-card';
    card.dataset.tutorId = tutor.id;
    card.dataset.tutorName = tutor.name;
    
    card.innerHTML = `
        <div class="tutor-avatar">${getTutorInitial(tutor.name)}</div>
        <div class="tutor-name">${tutor.name}</div>
        <button class="select-tutor-btn" data-tutor-id="${tutor.id}" data-tutor-name="${tutor.name}">
            Select Tutor
        </button>
    `;
    return card;
}

function displayTutors(availableTutors) {
    tutorList.innerHTML = '';
    
    if (availableTutors.length === 0) {
        tutorList.innerHTML = '<p class="loading-message">No tutors were found for this slot. Please go back and try a different time.</p>';
        return;
    }
    
    availableTutors.forEach(tutor => {
        const card = createTutorCard(tutor);
        tutorList.appendChild(card);
    });
    
    attachTutorSelectListeners();
}

function attachTutorSelectListeners() {
    const selectButtons = document.querySelectorAll('.select-tutor-btn');
    selectButtons.forEach(button => {
        button.addEventListener('click', function(event) {
            event.stopPropagation();
            const tutorId = this.dataset.tutorId;
            const tutorName = this.dataset.tutorName;
            selectTutor(tutorId, tutorName);
        });
    });
    
    const tutorCards = document.querySelectorAll('.tutor-card');
    tutorCards.forEach(card => {
        card.addEventListener('click', function() {
            const tutorId = this.dataset.tutorId;
            const tutorName = this.dataset.tutorName;
            selectTutor(tutorId, tutorName);
        });
    });
}

function selectTutor(tutorId, tutorName) {
    const bookingData = loadBookingData();
    if (!bookingData) return;
    
    bookingData.tutorId = tutorId;
    bookingData.tutorName = tutorName;
    
    sessionStorage.setItem('bookingData', JSON.stringify(bookingData));
    
    const allCards = document.querySelectorAll('.tutor-card');
    allCards.forEach(card => {
        card.classList.remove('selected');
    });
    
    const selectedCard = document.querySelector(`[data-tutor-id="${tutorId}"]`);
    if (selectedCard) {
        selectedCard.classList.add('selected');
    }
    
    showConfirmation(bookingData);
    confirmationSection.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
}

function showConfirmation(bookingData) {
    selectedTutorName.textContent = bookingData.tutorName;
    confirmCourse.textContent = bookingData.course;
    
    const dateObj = new Date(bookingData.date + 'T00:00:00');
    const dateFormatted = dateObj.toLocaleDateString('en-US', {
        weekday: 'long',
        year: 'numeric',
        month: 'long',
        day: 'numeric'
    });
    confirmDate.textContent = dateFormatted;
    confirmTime.textContent = formatTimeDisplay(bookingData.time);
    confirmTutor.textContent = bookingData.tutorName;
    
    confirmationSection.style.display = 'block';
}

changeTutorBtn.addEventListener('click', function() {
    confirmationSection.style.display = 'none';
    const allCards = document.querySelectorAll('.tutor-card');
    allCards.forEach(card => {
        card.classList.remove('selected');
    });
    tutorList.scrollIntoView({ behavior: 'smooth', block: 'start' });
});

backBtn.addEventListener('click', function() {
    window.location.href = 'Booking.html';
});

confirmBookingBtn.addEventListener('click', async function() {
    
    confirmBookingBtn.disabled = true;
    confirmBookingBtn.textContent = 'Confirming...';

    const bookingData = loadBookingData();
    if (!bookingData || !bookingData.tutorId) {
        alert('Error: Tutor not selected.');
        confirmBookingBtn.disabled = false;
        confirmBookingBtn.textContent = 'Confirm Booking →';
        return;
    }

    const userDataString = sessionStorage.getItem('studyBuddyUser');
    if (!userDataString) {
        alert('You must be logged in to book. Redirecting to login.');
        window.location.href = 'LoginAndRegister.html';
        return;
    }
    const userData = JSON.parse(userDataString);
    const studentRefNo = userData.refNo;

    const finalBookingData = {
        course: bookingData.course,
        date: bookingData.date,
        time: bookingData.time,
        tutorId: bookingData.tutorId,
        sRefNo: studentRefNo
    };

    try {
        const response = await fetch('http://localhost:3000/api/confirm-booking', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(finalBookingData)
        });

      const result = await response.json();

        if (result.success) {
            // --- REPLACED ---
            showStyledMessage("Booking Confirmed! You will receive a confirmation email shortly.", false, confirmBookingBtn);
            sessionStorage.removeItem('bookingData');
            // Give the user a moment to read the message before redirecting
            setTimeout(() => {
                window.location.href = 'Booking.html';
            }, 2500); // Wait 2.5 seconds
        
        } else {
            // --- REPLACED ---
            showStyledMessage('Booking Failed: ' + result.message, true, confirmBookingBtn);
            confirmBookingBtn.disabled = false;
            confirmBookingBtn.textContent = 'Confirm Booking →';
        }

    } catch (error) {
        console.error('Booking confirmation error:', error);
        // --- REPLACED ---
        showStyledMessage('Could not connect to the booking server. Please try again.', true, confirmBookingBtn);
        confirmBookingBtn.disabled = false;
        confirmBookingBtn.textContent = 'Confirm Booking →';
    }
});

async function initializePage() {
    console.log('Tutor selection page loaded');
    
    const bookingData = loadBookingData();
    if (!bookingData) return;
    
    displayBookingSummary(bookingData);
    
    const availableTutors = await getAvailableTutors(bookingData);
    
    displayTutors(availableTutors);
    
    if (bookingData.tutorId && bookingData.tutorName) {
        selectTutor(bookingData.tutorId, bookingData.tutorName);
    }
}

initializePage();

