document.addEventListener("DOMContentLoaded", () => {
    
    const userDataString = sessionStorage.getItem("studyBuddyUser");
    if (!userDataString) {
        alert("You must be logged in to view this page.");
        window.location.href = "homepage.html";
        return;
    }

    const userData = JSON.parse(userDataString);

    if (userData.role !== 1) {
        alert("This page is for tutors only.");
        window.location.href = "Booking.html";
        return;
    }

    const tRefNo = userData.refNo;
    const tutorName = userData.firstName;
    
    document.getElementById("header-welcome").textContent = `Welcome, ${tutorName}!`;

    document.getElementById("logout-btn").addEventListener("click", () => {
        sessionStorage.clear();
        window.location.href = "homepage.html";
    });

    const bookSessionLink = document.querySelector('a[href="Booking.html"]');
    if (bookSessionLink) {
        bookSessionLink.style.display = "none";
    }

    const saveButton = document.getElementById("save-schedule-btn");
    const weekSelector = document.getElementById("week-selector");

    const pendingAdditions = new Set();
    const pendingDeletions = new Set();
    let weekDates = {};

    function getYYYYMMDD(date) {
        const year = date.getFullYear();
        const month = String(date.getMonth() + 1).padStart(2, '0');
        const day = String(date.getDate()).padStart(2, '0');
        return `${year}-${month}-${day}`;
    }

    function getDatesForWeek(selectedDateStr) {
        const newWeekDates = {};
        const selectedDate = new Date(selectedDateStr + "T12:00:00Z"); 
        const dayOfWeek = selectedDate.getUTCDay();
        const days = ["sunday", "monday", "tuesday", "wednesday", "thursday", "friday", "saturday"];

        const sunday = new Date(selectedDate);
        sunday.setUTCDate(selectedDate.getUTCDate() - dayOfWeek);

        for (let i = 0; i < 7; i++) {
            const date = new Date(sunday);
            date.setUTCDate(sunday.getUTCDate() + i);
            newWeekDates[days[i]] = getYYYYMMDD(date);
            

            const label = document.querySelector(`label[for="${days[i]}"] + .day-date-label`);
            if (label) {
                label.textContent = `(${newWeekDates[days[i]]})`;
            }
        }
        return newWeekDates;
    }

    function getFullDateTime(dayName, time) {
        const date = weekDates[dayName];
        if (!date || !time) return null;
        const [hour, minute] = time.split(':');
        return `${date} ${String(hour).padStart(2, '0')}:${String(minute).padStart(2, '0')}:00`;
    }

    function formatTimeDisplay(time) {
        const [hourStr, minuteStr] = time.split(':');
        const hour = parseInt(hourStr);
        
        const startHourFormatted = hour === 0 ? '12:00 AM' :
                                  hour < 12 ? `${hour}:00 AM` :
                                  hour === 12 ? '12:00 PM' :
                                  `${hour - 12}:00 PM`;
        
        const endHour = (hour + 1) % 24;
        const endHourFormatted = endHour === 0 ? '12:00 AM' :
                                endHour < 12 ? `${endHour}:00 AM` :
                                endHour === 12 ? '12:00 PM' :
                                `${endHour - 12}:00 PM`;

        return `${startHourFormatted} - ${endHourFormatted}`;
    }
    
    async function loadSchedule() {
        pendingAdditions.clear();
        pendingDeletions.clear();
        document.querySelectorAll(".times").forEach(div => div.innerHTML = "");

        const startDate = weekDates.sunday;
        const nextSunday = new Date(weekDates.saturday + "T12:00:00Z");
        nextSunday.setUTCDate(nextSunday.getUTCDate() + 1);
        const endDate = getYYYYMMDD(nextSunday);
        
        try {
            const response = await fetch(`http://localhost:3000/api/availability?tRefNo=${tRefNo}&startDate=${startDate}&endDate=${endDate}`, { method: 'GET' });
            const result = await response.json();
            if (!result.success) throw new Error(result.message);

            document.querySelectorAll('.day input[type="checkbox"]').forEach(box => {
                if (box.checked) {
                    const dayName = box.id;
                    const timesDiv = document.getElementById(dayName + '-times');
                    createAddButton(timesDiv);
                }
            });

            for (const slot of result.slots) {
                const slotDate = new Date(slot.TimeSlot);
                const time = `${String(slotDate.getUTCHours()).padStart(2, '0')}:${String(slotDate.getUTCMinutes()).padStart(2, '0')}`;
                const dayName = ["sunday", "monday", "tuesday", "wednesday", "thursday", "friday", "saturday"][slotDate.getUTCDay()];
                const container = document.getElementById(`${dayName}-times`);
                
                if (container) {
                    const checkbox = document.getElementById(dayName);
                    if (!checkbox.checked) {
                        checkbox.checked = true;
                    }
                    const studentName = slot.IsBooked ? `${slot.StudentFirstName} ${slot.StudentLastName}` : null;
                    addSlotToUI(container, {
                        time: time,
                        isBooked: slot.IsBooked,
                        studentName: studentName
                    }, false);
                }
            }
        } catch (error) {
            console.error("Error loading schedule:", error);
            alert("Could not load your schedule.");
        }
    }

    
    function addSlotToUI(container, slotData = null, isNew = true) {
        const dayName = container.id.split('-')[0];
        const slot = document.createElement('div');
        slot.classList.add('slot');
        slot.dataset.isNew = isNew;

        const del = document.createElement('button');
        del.classList.add('del-btn');
        del.innerHTML = '<i class="fa fa-trash" aria-hidden="true"></i>';

        let timeElement; 

        if (isNew) {
            
            timeElement = document.createElement('select');
            
            
            const placeholder = document.createElement('option');
            placeholder.value = "";
            placeholder.textContent = "-- Select a time --";
            timeElement.appendChild(placeholder);

            
            for (let i = 0; i < 24; i++) {
                const option = document.createElement('option');
                const time = `${String(i).padStart(2, '0')}:00`;
                option.value = time; 
                option.textContent = formatTimeDisplay(time); 
                timeElement.appendChild(option);
            }
            
            timeElement.onchange = (e) => {
                const onTheHourTime = e.target.value;
                if (!onTheHourTime) return;
                const dateTime = getFullDateTime(dayName, onTheHourTime);
                pendingAdditions.add(dateTime);
            };

            del.onclick = () => {
                const dateTime = getFullDateTime(dayName, timeElement.value);
                pendingAdditions.delete(dateTime); 
                container.removeChild(slot);
            };
            
            slot.appendChild(timeElement);

        } else {
            
            slot.dataset.time = slotData.time; 
            timeElement = document.createElement('span');
            timeElement.className = 'time-display';
            timeElement.textContent = formatTimeDisplay(slotData.time); 
            slot.appendChild(timeElement);

            if (slotData.isBooked) {
                slot.classList.add('booked');
                del.style.display = 'none'; 
                const bookedLabel = document.createElement('span');
                bookedLabel.className = 'booked-label';
                bookedLabel.textContent = `Booked by: ${slotData.studentName}`;
                slot.appendChild(bookedLabel);
            } else {
                del.onclick = () => {
                    const dateTime = getFullDateTime(dayName, slot.dataset.time);
                    if (slot.classList.toggle('to-delete')) {
                        pendingDeletions.add(dateTime);
                    } else {
                        pendingDeletions.delete(dateTime);
                    }
                };
            }
        }

        slot.appendChild(del);

        const addBtn = container.querySelector('.add-btn');
        if (addBtn) {
            container.insertBefore(slot, addBtn);
        } else {
            container.appendChild(slot);
        }
    }

       weekSelector.addEventListener("change", () => {
        
        weekDates = getDatesForWeek(weekSelector.value);
        loadSchedule();
    });
    
    saveButton.addEventListener("click", async () => {
        saveButton.disabled = true;
        saveButton.textContent = "Saving...";
        let errors = [];
        try {
            if (pendingDeletions.size > 0) {
                for (const timeSlot of pendingDeletions) {
                    const res = await fetch('http://localhost:3000/api/availability', {
                        method: 'DELETE',
                        headers: { 'Content-Type': 'application/json' },
                        body: JSON.stringify({ tRefNo: tRefNo, timeSlot: timeSlot })
                    });
                    if (!res.ok) errors.push(`Failed to delete ${timeSlot}`);
                }
            }
            if (pendingAdditions.size > 0) {
                const slotsArray = Array.from(pendingAdditions);
                const res = await fetch('http://localhost:3000/api/availability', {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({ tRefNo: tRefNo, slots: slotsArray })
                });
                if (!res.ok) errors.push(`Failed to add new slots.`);
            }
            if (errors.length > 0) {
                showStyledMessage("Some changes failed to save: " + errors.join(", "), true, saveButton);
            } else {
                showStyledMessage("Schedule saved successfully!", false, saveButton);
            }
        } catch (error) {
            console.error("Error saving schedule:", error);
            // --- REPLACED ---
            showStyledMessage("A critical error occurred while saving.", true, saveButton);
        } finally {
            saveButton.disabled = false;
            saveButton.textContent = "Save All Changes";
            loadSchedule();
        }
    });

    function createAddButton(timesDiv) {
        if (timesDiv.querySelector('.add-btn')) return;
        const addBtn = document.createElement('button');
        addBtn.textContent = '+';
        addBtn.classList.add('add-btn');
        addBtn.onclick = () => addSlotToUI(timesDiv, null, true); 
        timesDiv.appendChild(addBtn);
    }

    document.querySelectorAll('.day input[type="checkbox"]').forEach(box => {
        const dayName = box.id;
        const timesDiv = document.getElementById(dayName + '-times');
        box.addEventListener('change', function() {
            if (this.checked) {
                createAddButton(timesDiv);
            } else {
                timesDiv.innerHTML = '';
            }
        });
        
        const dateLabel = document.createElement('span');
        dateLabel.classList.add('day-date-label');
        box.parentElement.appendChild(dateLabel);
    });

    weekSelector.value = getYYYYMMDD(new Date());
    weekSelector.dispatchEvent(new Event('change'));
});

