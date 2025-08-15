const mongoose = require("mongoose");
require("dotenv").config();
const fs = require("fs");
const path = require("path");
const { EJSON } = require("bson"); // Import EJSON for BSON serialization

// Replace with your MongoDB URI
const mongoURI = process.env.EXPORT_DB_URL;
const dbName = mongoURI.split("/").pop(); // Extract database name from URI

// Get the current date in YYYY-MM-DD format
const date = new Date();
const formattedDate = date.toISOString().split("T")[0]; // Format as YYYY-MM-DD

// Create Backups directory if not present
const backupPath = path.join(__dirname, "Backups");

// Create the directory if it doesn't exist
if (!fs.existsSync(backupPath)) {
  fs.mkdirSync(backupPath);
}

// Create a folder name based on database name and current date
const folderName = `${dbName}_${formattedDate}`;
const folderPath = path.join(__dirname, "Backups", folderName);

// Create the directory if it doesn't exist
if (!fs.existsSync(folderPath)) {
  fs.mkdirSync(folderPath);
}

mongoose.connect(mongoURI);

const db = mongoose.connection;

async function exportDatabase() {
  try {
    await db.once("open", async () => {
      console.log("Connected to MongoDB.");

      // List all collections in the database
      const collections = await db.db.listCollections().toArray();

      for (const collection of collections) {
        const collectionName = collection.name;

        // Fetch all data from the collection
        const data = await db.collection(collectionName).find({}).toArray();

        // Serialize the data using EJSON for type preservation
        const bsonData = EJSON.stringify(data, { relaxed: false });

        // Write the BSON data to a file for each collection
        const filePath = path.join(folderPath, `${collectionName}.bson`);
        fs.writeFileSync(filePath, bsonData);

        console.log(
          `✔️  Exported collection: ${collectionName} to ${filePath}`
        );
      }

      mongoose.connection.close(); // Close the connection after exporting
    });
  } catch (err) {
    console.error("Error exporting database:", err);
    mongoose.connection.close();
  }
}

// Run the export function
exportDatabase();
