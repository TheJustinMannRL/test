const courseSelect = document.getElementById('course-select');
const dateSelect = document.getElementById('date-select');
const timeSelect = document.getElementById('time-select');
const checkAvailabilityBtn = document.getElementById('check-availability-btn');
const continueBtn = document.getElementById('continue-btn');
const availabilityResult = document.getElementById('availability-result');
const availableMessage = document.getElementById('available-message');
const unavailableMessage = document.getElementById('unavailable-message');
const tutorCount = document.getElementById('tutor-count');
const unavailableTime = document.getElementById('unavailable-time');
const alternativeTimes = document.getElementById('alternative-times');
const selectionForm = document.getElementById('selection-form');

function setupDatePicker() {
    const today = new Date();
    const year = today.getFullYear();
    const month = String(today.getMonth() + 1).padStart(2, '0');
    const day = String(today.getDate()).padStart(2, '0');
    const todayFormatted = `${year}-${month}-${day}`;
    dateSelect.min = todayFormatted;
    
    const maxDate = new Date();
    maxDate.setMonth(maxDate.getMonth() + 3);
    const maxYear = maxDate.getFullYear();
    const maxMonth = String(maxDate.getMonth() + 1).padStart(2, '0');
    const maxDay = String(maxDate.getDate()).padStart(2, '0');
    const maxDateFormatted = `${maxYear}-${maxMonth}-${maxDay}`;
    dateSelect.max = maxDateFormatted;
}
setupDatePicker();

function updateAvailableTimeSlots() {
    const selectedDate = dateSelect.value;
    if (!selectedDate) return;
    
    const today = new Date();
    const todayFormatted = `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, '0')}-${String(today.getDate()).padStart(2, '0')}`;
    
    if (selectedDate === todayFormatted) {
        const currentHour = today.getHours();
        const timeOptions = timeSelect.querySelectorAll('option');
        
        timeOptions.forEach(option => {
            if (option.value === '') return;
            const startHour = parseInt(option.value.split(':')[0]);
            
            if (startHour <= currentHour) {
                option.disabled = true;
                option.style.color = '#999';
            } else {
                option.disabled = false;
                option.style.color = '';
            }
        });
        
        const currentSelection = timeSelect.value;
        if (currentSelection) {
            const selectedStartHour = parseInt(currentSelection.split(':')[0]);
            if (selectedStartHour <= currentHour) {
                timeSelect.value = '';
                resetAvailabilityCheck();
            }
        }
    } else {
        const timeOptions = timeSelect.querySelectorAll('option');
        timeOptions.forEach(option => {
            if (option.value === '') return;
            option.disabled = false;
            option.style.color = '';
        });
    }
}
dateSelect.addEventListener('change', function() {
    updateAvailableTimeSlots();
    resetAvailabilityCheck();
});
updateAvailableTimeSlots();

function checkFormComplete() {
    const course = courseSelect.value;
    const date = dateSelect.value;
    const time = timeSelect.value;
    
    if (course && date && time) {
        checkAvailabilityBtn.style.display = 'block';
    } else {
        checkAvailabilityBtn.style.display = 'none';
        availabilityResult.style.display = 'none';
        continueBtn.style.display = 'none';
    }
}

function resetAvailabilityCheck() {
    availabilityResult.style.display = 'none';
    continueBtn.style.display = 'none';
    availableMessage.style.display = 'none';
    unavailableMessage.style.display = 'none';
    checkFormComplete();
}
courseSelect.addEventListener('change', resetAvailabilityCheck);
dateSelect.addEventListener('change', resetAvailabilityCheck);
timeSelect.addEventListener('change', resetAvailabilityCheck);

async function checkTutorAvailability(course, date, time) {
    try {
        const response = await fetch('http://localhost:3000/api/check-availability', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
                course: course,
                date: date,
                time: time
            })
        });
        
        if (!response.ok) {
            const errorResult = await response.json();
            throw new Error(errorResult.message || 'Server error');
        }
        
        const result = await response.json();
        
        if (result.success) {
            return result.data;
        } else {
            throw new Error(result.message);
        }
        
    } catch (error) {
        console.error('Error checking availability:', error);
        alert('Could not connect to the availability server. ' + error.message);
        return {
            available: false,
            tutorCount: 0,
            alternatives: []
        };
    }
}

checkAvailabilityBtn.addEventListener('click', async function() {
    checkAvailabilityBtn.textContent = 'Checking...';
    checkAvailabilityBtn.disabled = true;

    const course = courseSelect.value;
    const date = dateSelect.value;
    const time = timeSelect.value;
    
    const result = await checkTutorAvailability(course, date, time);
    
    checkAvailabilityBtn.textContent = 'Check Availability';
    checkAvailabilityBtn.disabled = false;
    availabilityResult.style.display = 'block';
    
    if (result.available) {
        availableMessage.style.display = 'flex';
        unavailableMessage.style.display = 'none';
        tutorCount.textContent = result.tutorCount;
        continueBtn.style.display = 'block';
        
    } else {
        availableMessage.style.display = 'none';
        unavailableMessage.style.display = 'flex';
        unavailableTime.textContent = formatTimeDisplay(time);
        continueBtn.style.display = 'none';
        
        const alternatives = result.alternatives;
        alternativeTimes.innerHTML = '';
        
        if (alternatives.length > 0) {
            alternatives.forEach(alt => {
                const button = document.createElement('button');
                button.className = 'alt-time-btn';
                button.textContent = `${formatTimeDisplay(alt.time)} (${alt.tutorCount} tutor${alt.tutorCount > 1 ? 's' : ''})`;
                
                button.onclick = function() {
                    timeSelect.value = alt.time;
                    checkAvailabilityBtn.click();
                };
                alternativeTimes.appendChild(button);
            });
            
        } else {
            alternativeTimes.innerHTML = '<p style="color: var(--shsu-gray-medium); font-style: italic;">No nearby times available. Please try a different date.</p>';
        }
    }
});

selectionForm.addEventListener('submit', function(event) {
    event.preventDefault();
    
    const selectedCourse = courseSelect.value;
    const selectedDate = dateSelect.value;
    const selectedTime = timeSelect.value;
    const selectedTutorCount = tutorCount.textContent;
    
    const bookingData = {
        course: selectedCourse,
        date: selectedDate,
        time: selectedTime,
        tutorCount: selectedTutorCount
    };
    
    sessionStorage.setItem('bookingData', JSON.stringify(bookingData));
    console.log('Booking data saved:', sessionStorage.getItem('bookingData'));
    window.location.href = 'booking-confirm.html';
});

console.log('Booking Select Page JavaScript Loaded Successfully');