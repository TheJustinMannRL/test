-- Create the database if it doesn't already exist
CREATE DATABASE IF NOT EXISTS study_buddy_db;

-- Switch to the newly created database
USE study_buddy_db;

-- 1. Classes Table (Independent)
-- Stores the list of subjects available for tutoring.
-- Make sure to INSERT your classes here!
-- e.g., INSERT INTO Classes (ClassNo, ClassName) VALUES ('COSC4319', 'Software Engineering');
CREATE TABLE IF NOT EXISTS Classes (
    ClassNo VARCHAR(50) PRIMARY KEY, -- Subject identifier (e.g., 'COSC4319')
    ClassName VARCHAR(100) NOT NULL  -- Full name of the class
);

-- 2. Users Table
-- Stores all users (Student or Tutor)
CREATE TABLE IF NOT EXISTS Users (
    RefNo VARCHAR(60) PRIMARY KEY,
    SamID VARCHAR(50) UNIQUE NOT NULL,
    -- Role: 0 = Student, 1 = Tutor
    Role INT NOT NULL CHECK (Role IN (0, 1)),
    FirstName VARCHAR(35) NOT NULL, 
    LastName VARCHAR(35) NOT NULL, 
    PasswordHash VARCHAR(255) NOT NULL 
);

-- 3. Students Table
-- A User 'is a' Student
CREATE TABLE IF NOT EXISTS Students (
    SRefNo VARCHAR(60) PRIMARY KEY, -- StudentRefNo
    FOREIGN KEY (SRefNo) REFERENCES Users(RefNo)
);

-- 4. Tutors Table
-- A User 'is a' Tutor
CREATE TABLE IF NOT EXISTS Tutors (
    TRefNo VARCHAR(60) PRIMARY KEY, -- TutorRefNo
    FOREIGN KEY (TRefNo) REFERENCES Users(RefNo),
    ClassNo VARCHAR(50) NOT NULL,
    FOREIGN KEY (ClassNo) REFERENCES Classes(ClassNo)
);

-- 5. Avail Table (Availability)
-- Stores the specific DATETIME slots marked as available by a tutor.
CREATE TABLE IF NOT EXISTS Avail (
    AvailID INT PRIMARY KEY AUTO_INCREMENT,
    TRefNo VARCHAR(60) NOT NULL,
    FOREIGN KEY (TRefNo) REFERENCES Tutors(TRefNo),
    
    -- The specific time and class for which the slot is offered
    TimeSlot DATETIME NOT NULL,
    ClassNo VARCHAR(50) NOT NULL,
    FOREIGN KEY (ClassNo) REFERENCES Classes(ClassNo),
    
    -- Status flag: TRUE if booked, FALSE if available
    IsBooked BOOLEAN DEFAULT FALSE,

    -- Constraint to prevent the same tutor from setting the exact same slot twice
    UNIQUE (TRefNo, TimeSlot, ClassNo)
);

-- 6. Bookings Table
-- Records the actual booking transaction.
CREATE TABLE IF NOT EXISTS Bookings (
    BookingNo INT PRIMARY KEY AUTO_INCREMENT,
    
    -- Foreign Key to the specific Avail slot that was taken
    -- This key is UNIQUE because an Avail slot should only appear in one active booking
    AvailID INT UNIQUE NOT NULL,  
    FOREIGN KEY (AvailID) REFERENCES Avail(AvailID), 
    
    -- Student who made the booking
    SRefNo VARCHAR(60) NOT NULL,
    FOREIGN KEY (SRefNo) REFERENCES Students(SRefNo),

    -- Redundant fields from Avail, captured here as a snapshot
    TRefNo VARCHAR(60) NOT NULL,
    FOREIGN KEY (TRefNo) REFERENCES Tutors(TRefNo),
    
    ClassNo VARCHAR(50) NOT NULL,
    TimeSlot DATETIME NOT NULL,
    
    -- NEW: Columns for handling cancellations
    IsCancelled BOOLEAN NOT NULL DEFAULT FALSE,
    CancelComment TEXT DEFAULT NULL
);

-- Add default classes if they don't exist
INSERT IGNORE INTO Classes (ClassNo, ClassName) VALUES ('COSC4319', 'Software Engineering');
INSERT IGNORE INTO Classes (ClassNo, ClassName) VALUES ('COSC3319', 'Data Structures and Algorithms');