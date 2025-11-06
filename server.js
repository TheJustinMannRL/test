//Base file for running server using node.js

//requried constants, packages, and files
const express = require('express'); //is a express application
const mysql = require('mysql2/promise'); //requires sql
const bcrypt = require('bcrypt'); //passowrd hash and encrypter
const cors = require('cors'); //needed for security, allows cross file fetching

const db = mysql.createPool({ //creates connection pool for database
    host: 'localhost',       
    user: 'root',           
    password: '',            
    database: 'study_buddy_db',
    timezone: '+00:00'
});

const app = express(); //declares application
const PORT = 3000; //port used
const saltRounds = 10; //salting rounds for password encryption


app.use(express.json());
app.use(cors()); 


app.post('/api/register', async (req, res) => { 
    const { 
        FirstName: firstName, 
        Surname: lastName, 
        "Sam ID": samId, 
        password, 
        Role: roleName,
        ClassNo: classNo 
    } = req.body;

    if (!firstName || !lastName || !samId || !password || !roleName) {
        return res.status(400).json({ success: false, message: "All fields are required." });
    }
    
    const samIdRegex = /^\d{9}$/; // Requires exactly 9 digits
    if (!samIdRegex.test(samId)) {
        return res.status(400).json({ success: false, message: "Sam ID must be exactly 9 digits." });
    }

    //password Validation
    //requires: 8+ chars, 1 uppercase, 1 lowercase, 1 number, 1 symbol
    const passwordRegex = /^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[@$!%*?&])[A-Za-z\d@$!%*?&]{8,}$/;
    if (!passwordRegex.test(password)) {
        return res.status(400).json({ 
            success: false, 
            message: "Password does not meet requirements. Must be 8+ characters, with at least one uppercase, one lowercase, one number, and one symbol (@$!%*?&)." 
        });
    }
    const roleValue = (roleName === "Admin") ? 1 : 0;
    
    if (roleValue === 1 && !classNo) {
        return res.status(400).json({ success: false, message: "Tutors must select a class to tutor." });
    }

    const refNo = `${samId.trim()}-${roleValue}`;
    const hashedPassword = await bcrypt.hash(password, saltRounds);

    let connection;
    try {
        connection = await db.getConnection();
        await connection.beginTransaction();

        const usersSql = `
            INSERT INTO Users 
                (RefNo, SamID, Role, FirstName, LastName, PasswordHash) 
            VALUES 
                (?, ?, ?, ?, ?, ?)
        `;
        await connection.execute(usersSql, [refNo, samId, roleValue, firstName, lastName, hashedPassword]);

        if (roleValue === 1) {
            const tutorSql = "INSERT INTO Tutors (TRefNo, ClassNo) VALUES (?, ?)";
            await connection.execute(tutorSql, [refNo, classNo]);
        } else {
            const studentSql = "INSERT INTO Students (SRefNo) VALUES (?)";
            await connection.execute(studentSql, [refNo]);
        }

        await connection.commit();
        
        res.json({ success: true, message: "Registration successful!" });

    } catch (error) { 
        if (connection) await connection.rollback();
        
        if (error.code === 'ER_DUP_ENTRY') {
            return res.status(400).json({ 
                success: false, 
                message: "A user is already registered with that Sam ID."
            });
        }
        res.status(500).json({ success: false, message: "A server error occurred during registration." });
    } finally {
        if (connection) connection.release();
    }
});


app.post('/api/login', async (req, res) => { 
    const { "Sam ID": samId, password } = req.body;

    if (!samId || !password) {
        return res.status(400).json({ success: false, message: "Sam ID and password are required." });
    }

    try {
        const findUserSql = "SELECT * FROM Users WHERE SamID = ?";
        const [users] = await db.execute(findUserSql, [samId]);

        if (users.length === 0) {
            return res.status(401).json({ success: false, message: "Invalid credentials." });
        }

        const user = users[0];
        const isMatch = await bcrypt.compare(password, user.PasswordHash);

        if (isMatch) {
            res.json({ 
                success: true, 
                message: "Login successful!",
                role: user.Role,
                refNo: user.RefNo,
                firstName: user.FirstName
            });
        } else {
            res.status(401).json({ success: false, message: "Invalid credentials." });
        }

    } catch (error) {
        console.error("Login error:", error);
        res.status(500).json({ success: false, message: "A server error occurred during login." });
    }
});

app.post('/api/check-availability', async (req, res) => {
    const { course, date, time } = req.body; 

    if (!course || !date || !time) {
        return res.status(400).json({ success: false, message: "Course, date, and time are required." });
    }

    try {
        const selectedStartHour = parseInt(time.split(':')[0]);
        const minHour = selectedStartHour - 2;
        const maxHour = selectedStartHour + 2;

        const query = `
            SELECT 
                Avail.TimeSlot,
                COUNT(DISTINCT Avail.TRefNo) AS tutorCount
            FROM 
                Avail
            JOIN 
                Tutors ON Avail.TRefNo = Tutors.TRefNo
            WHERE 
                Avail.ClassNo = ?           
                AND DATE(Avail.TimeSlot) = ? 
                AND HOUR(Avail.TimeSlot) >= ?  
                AND HOUR(Avail.TimeSlot) <= ?  
                AND Avail.IsBooked = FALSE
            GROUP BY 
                Avail.TimeSlot
            ORDER BY 
                Avail.TimeSlot;
        `;

        const [results] = await db.execute(query, [course, date, minHour, maxHour]);

        let availabilityResponse = {
            available: false,
            tutorCount: 0,
            alternatives: []
        };

        const formatSlot = (dateTime) => {
            const hour = new Date(dateTime).getUTCHours();
            const nextHour = (hour + 1) % 24;
            return `${String(hour).padStart(2, '0')}:00-${String(nextHour).padStart(2, '0')}:00`;
        };
        
        for (const row of results) {
            const rowTimeSlot = formatSlot(row.TimeSlot);
            const count = parseInt(row.tutorCount, 10);

            if (rowTimeSlot === time) {
                availabilityResponse.available = true;
                availabilityResponse.tutorCount = count;
            } else {
                availabilityResponse.alternatives.push({
                    time: rowTimeSlot,
                    tutorCount: count
                });
            }
        }
        
        res.json({ success: true, data: availabilityResponse });

    } catch (error) {
        console.error("Check availability error:", error);
        res.status(500).json({ success: false, message: "A server error occurred while checking availability." });
    }
});

app.post('/api/get-tutors', async (req, res) => {
    const { course, date, time } = req.body;

    if (!course || !date || !time) {
        return res.status(400).json({ success: false, message: "Course, date, and time are required." });
    }

    try {
        const startHour = String(time.split(':')[0]).padStart(2, '0');
        const timeSlot = `${date} ${startHour}:00:00`; 

        const query = `
            SELECT 
                U.FirstName, 
                U.LastName, 
                T.TRefNo 
            FROM 
                Users U
            JOIN 
                Tutors T ON U.RefNo = T.TRefNo
            JOIN 
                Avail A ON T.TRefNo = A.TRefNo
            WHERE 
                A.ClassNo = ? 
                AND A.TimeSlot = ? 
                AND A.IsBooked = FALSE;
        `;

        const [tutors] = await db.execute(query, [course, timeSlot]);

        const formattedTutors = tutors.map(tutor => ({
            id: tutor.TRefNo,
            name: `${tutor.FirstName} ${tutor.LastName}`
        }));

        res.json({ success: true, tutors: formattedTutors });

    } catch (error) {
        console.error("Get tutors error:", error);
        res.status(500).json({ success: false, message: "A server error occurred while fetching tutors." });
    }
});

app.post('/api/confirm-booking', async (req, res) => {
    const { course, date, time, tutorId, sRefNo } = req.body;
    
    if (!course || !date || !time || !tutorId || !sRefNo) {
        return res.status(400).json({ success: false, message: "Incomplete booking data." });
    }

    const startHour = String(time.split(':')[0]).padStart(2, '0');
    const timeSlot = `${date} ${startHour}:00:00`;
    
    let connection;
    try {
        connection = await db.getConnection();
        await connection.beginTransaction();

        const findAvailSql = `
            SELECT AvailID 
            FROM Avail 
            WHERE TRefNo = ? 
              AND ClassNo = ? 
              AND TimeSlot = ? 
              AND IsBooked = FALSE
            FOR UPDATE
        `; 
        
        const [availRows] = await connection.execute(findAvailSql, [tutorId, course, timeSlot]);

        if (availRows.length === 0) {
            await connection.rollback();
            return res.status(409).json({ success: false, message: "Sorry, this slot was just booked by someone else. Please try again." });
        }

        const availId = availRows[0].AvailID;

        const updateAvailSql = "UPDATE Avail SET IsBooked = TRUE WHERE AvailID = ?";
        const [updateResult] = await connection.execute(updateAvailSql, [availId]);

        if (updateResult.affectedRows === 0) {
            await connection.rollback();
            return res.status(500).json({ success: false, message: "Failed to update the availability slot." });
        }

        const insertBookingSql = `
            INSERT INTO Bookings (AvailID, SRefNo, TRefNo, ClassNo, TimeSlot)
            VALUES (?, ?, ?, ?, ?)
        `;
        await connection.execute(insertBookingSql, [availId, sRefNo, tutorId, course, timeSlot]);

        await connection.commit();
        
        res.json({ success: true, message: "Booking confirmed!" });

    } catch (error) {
        if (connection) await connection.rollback();
        console.error("Booking confirmation error:", error);
        res.status(500).json({ success: false, message: "A server error occurred during the booking process." });
    } finally {
        if (connection) connection.release();
    }
});

app.get('/api/availability', async (req, res) => {
    const { tRefNo, startDate, endDate } = req.query; 

    if (!tRefNo || !startDate || !endDate) {
        return res.status(400).json({ success: false, message: "Tutor RefNo, startDate, and endDate are required." });
    }

    try {
        const query = `
            SELECT 
                A.AvailID, A.TimeSlot, A.ClassNo, A.IsBooked,
                U.FirstName AS StudentFirstName, 
                U.LastName AS StudentLastName
            FROM Avail A
            LEFT JOIN Bookings B ON A.AvailID = B.AvailID
            LEFT JOIN Users U ON B.SRefNo = U.RefNo
            WHERE A.TRefNo = ? 
              AND A.TimeSlot >= ?  -- Start of Sunday
              AND A.TimeSlot < ?   -- Start of next Sunday
            ORDER BY A.TimeSlot;
        `;
        const [slots] = await db.execute(query, [tRefNo, startDate, endDate]);
        
        res.json({ success: true, slots: slots });
    } catch (error) {
        console.error("Get availability error:", error);
        res.status(500).json({ success: false, message: "Error fetching availability." });
    }
});

app.post('/api/availability', async (req, res) => {
    const { tRefNo, slots } = req.body;

    if (!tRefNo || !slots || !Array.isArray(slots) || slots.length === 0) {
        return res.status(400).json({ success: false, message: "Tutor RefNo and a non-empty array of slots are required." });
    }

    let connection;
    try {
        connection = await db.getConnection();
        await connection.beginTransaction();

        const [tutorRows] = await connection.execute("SELECT ClassNo FROM Tutors WHERE TRefNo = ?", [tRefNo]);
        
        if (tutorRows.length === 0) {
            await connection.rollback();
            return res.status(404).json({ success: false, message: "Tutor not found or not fully registered." });
        }
        const classNo = tutorRows[0].ClassNo;

        const values = slots.map(slot => [tRefNo, slot, classNo, false]);

        const insertSql = `
            INSERT IGNORE INTO Avail (TRefNo, TimeSlot, ClassNo, IsBooked)
            VALUES ?
        `;
        
        const [result] = await connection.query(insertSql, [values]);

        await connection.commit();
        
        res.json({ success: true, message: `Added ${result.affectedRows} new slots.`, insertedCount: result.affectedRows });

    } catch (error) {
        if (connection) await connection.rollback();
        console.error("Post availability error:", error);
        res.status(500).json({ success: false, message: "Error saving availability." });
    } finally {
        if (connection) connection.release();
    }
});

app.delete('/api/availability', async (req, res) => {
    const { tRefNo, timeSlot } = req.body;

    if (!tRefNo || !timeSlot) {
        return res.status(400).json({ success: false, message: "Tutor RefNo and TimeSlot are required." });
    }

    try {
        const query = `
            DELETE FROM Avail 
            WHERE TRefNo = ? 
              AND TimeSlot = ? 
              AND IsBooked = FALSE;
        `;
        const [result] = await db.execute(query, [tRefNo, timeSlot]);

        if (result.affectedRows > 0) {
            res.json({ success: true, message: "Availability slot deleted." });
        } else {
            res.status(404).json({ success: false, message: "Slot not found or it is already booked." });
        }

    } catch (error) {
        console.error("Delete availability error:", error);
        res.status(500).json({ success: false, message: "Error deleting availability." });
    }
});


app.get('/api/my-bookings', async (req, res) => {
    const { refNo } = req.query; 

    if (!refNo) {
        return res.status(400).json({ success: false, message: "User RefNo is required." });
    }

    let query = '';
    const isTutor = refNo.endsWith('-1');
    
    if (isTutor) {
        query = `
            SELECT B.BookingNo, B.TimeSlot, B.ClassNo, C.ClassName, U.FirstName AS StudentFirstName, U.LastName AS StudentLastName
            FROM Bookings B
            JOIN Students S ON B.SRefNo = S.SRefNo
            JOIN Users U ON S.SRefNo = U.RefNo
            JOIN Classes C ON B.ClassNo = C.ClassNo
            WHERE B.TRefNo = ? 
              AND B.TimeSlot >= NOW()
            ORDER BY B.TimeSlot ASC;
        `;
    } else {
        query = `
            SELECT B.BookingNo, B.TimeSlot, B.ClassNo, C.ClassName, U.FirstName AS TutorFirstName, U.LastName AS TutorLastName
            FROM Bookings B
            JOIN Tutors T ON B.TRefNo = T.TRefNo
            JOIN Users U ON T.TRefNo = U.RefNo
            JOIN Classes C ON B.ClassNo = C.ClassNo
            WHERE B.SRefNo = ?
              AND B.TimeSlot >= NOW()
            ORDER BY B.TimeSlot ASC;
        `;
    }

    try {
        const [bookings] = await db.execute(query, [refNo]);
        res.json({ success: true, bookings: bookings, isTutor: isTutor });
    } catch (error) {
        console.error("Get my-bookings error:", error);
        res.status(500).json({ success: false, message: "Error fetching bookings." });
    }
});

app.post('/api/cancel-booking', async (req, res) => {
    const { bookingNo, refNo } = req.body;

    if (!bookingNo || !refNo) {
        return res.status(400).json({ success: false, message: "BookingNo and RefNo are required." });
    }

    let connection;
    try {
        connection = await db.getConnection();
        await connection.beginTransaction();

        const findBookingSql = `
            SELECT AvailID 
            FROM Bookings 
            WHERE BookingNo = ? 
              AND (SRefNo = ? OR TRefNo = ?)
            FOR UPDATE;
        `;
        const [bookingRows] = await connection.execute(findBookingSql, [bookingNo, refNo, refNo]);

        if (bookingRows.length === 0) {
            await connection.rollback();
            return res.status(404).json({ success: false, message: "Booking not found or you do not have permission to cancel it." });
        }
        
        const availId = bookingRows[0].AvailID;

        const deleteBookingSql = "DELETE FROM Bookings WHERE BookingNo = ?";
        await connection.execute(deleteBookingSql, [bookingNo]);

        const updateAvailSql = "UPDATE Avail SET IsBooked = FALSE WHERE AvailID = ?";
        await connection.execute(updateAvailSql, [availId]);

        await connection.commit();
        
        res.json({ success: true, message: "Booking cancelled successfully. The slot is now available again." });

    } catch (error) {
        if (connection) await connection.rollback();
        console.error("Cancel booking error:", error);
        res.status(500).json({ success: false, message: "Error cancelling booking." });
    } finally {
        if (connection) connection.release();
    }
});

app.listen(PORT, () => {
    console.log(`Study Buddy server running on http://localhost:${PORT}`);
});