// Imports the mysql2 library for connecting the server to the database
const mysql = require('mysql2');

// Database connection configuration with credentials
const db = mysql.createConnection({
    host:     'localhost',
    user:     'root',
    password: '!Password1015?',
    database: 'solitaire_db' 
});

// Connect to database and log status
db.connect((err) => {
    if (err) {
        console.error('Error connecting to MySQL database:', err);
        return;
    }
    console.log('Successfully connected to the MySQL database!');
});

//Function: insert a new user into the database
const createUser = (userData, callback) => {
    //MYSQL allows passing an object using SET
    const query = 'INSERT INTO users SET ?';
    db.query(query, userData, (err, results) => {
        //error
        if (err) return callback(err);
        //success
        callback(null, results);
    });
};

//Function: find a user by their username
const findUserByUsername = (username, callback) => {
    const query = 'SELECT * FROM users WHERE username = ?';
    db.query(query, [username], (err,results) => {
        //error
        if(err) return callback(err);
        //success: Return the first matching user row, undefined if not
        callback(null, results[0]);
        //results[0] need an array because mysql returns the database query as an array
    });
};
//Function: find a user by their email
const findUserByEmail = (email, callback) => {
    const query = 'SELECT * FROM users WHERE email = ?';
    db.query(query, [email], (err,results) => {
    //error
        if(err) return callback(err);
    //success
        callback(null,results[0]);
    });
};

//Save or update game state
const saveGameData = (saveData, callback) => {
    const query = `
        INSERT INTO saved_games (user_id, layout_state, foundation_state, stock_waste_state, current_score, elapsed_seconds)
        VALUES (?, ?, ?, ?, ?, ?)
        ON DUPLICATE KEY UPDATE
            layout_state = VALUES(layout_state),
            foundation_state = VALUES(foundation_state),
            stock_waste_state = VALUES(stock_waste_state),
            current_score = VALUES(current_score),
            elapsed_seconds = VALUES(elapsed_seconds)
    `;
    db.query(query, [
        saveData.userId,
        JSON.stringify(saveData.layoutState),
        JSON.stringify(saveData.foundationState),
        JSON.stringify(saveData.stockWasteState),
        saveData.currentScore || 0,
        saveData.elapsedSeconds || 0
    ], (err, results) => {
        if (err) return callback(err);
        callback(null,results);
    });
};

//Load game state by user_id
const loadGameData = (userId, callback) => {
    const query = 'SELECT layout_state, foundation_state, stock_waste_state, current_score, elapsed_seconds FROM saved_games WHERE user_id = ?';
    db.query(query, [userId], (err, results) => {
        if (err) return callback(err);
        callback(null, results[0]);
    });
};

// Export the connection so other files can use it
module.exports = { createUser, db, findUserByUsername, findUserByEmail, 
                saveGameData, loadGameData};