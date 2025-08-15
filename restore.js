const mongoose = require("mongoose");
require("dotenv").config();
const fs = require("fs");
const path = require("path");
const { EJSON } = require("bson"); // Import EJSON for BSON parsing

// MongoDB URI for the new database
const mongoURI = process.env.RESTORE_DB_URL;

// Get the folder name from the command-line argument
const folderName = process.argv[2]; // Pass the folder name as a command-line argument

if (!folderName) {
  console.error("Please provide the folder name as a command-line argument.");
  process.exit(1);
}

const folderPath = path.join(__dirname, "Backups", folderName);

// Connect to the new MongoDB database
mongoose.connect(mongoURI);

const db = mongoose.connection;

async function restoreDatabase() {
  try {
    // Wait for the connection to be established
    await db.once("open", async () => {
      console.log("Connected to MongoDB.");

      /*----------------------------START: Deleting previous data from collections--------------------- */
      const collections = await db.db.listCollections().toArray();

      for (const collection of collections) {
        const collectionName = collection.name;

        await db.collection(collectionName).deleteMany({});

        console.log(`⚠️ 💀  Deleting collection: ${collectionName}`);
      }

      /*----------------------------END: Deleting previous data from collections--------------------- */

      // List all BSON files in the specified folder
      const files = fs
        .readdirSync(folderPath)
        .filter((file) => file.endsWith(".bson"));
      console.log("Files found for restoration:", files);

      // Iterate over each BSON file and insert data into the corresponding collection
      for (const file of files) {
        const collectionName = file.replace(".bson", "");
        const filePath = path.join(folderPath, file);

        // Read the BSON file
        const bsonData = fs.readFileSync(filePath, "utf-8");

        // Parse BSON data back to its original form with preserved data types
        const data = EJSON.parse(bsonData);
        console.log(`🔃  Restoring data for collection: ${collectionName}`);

        // Insert the data into the new collection
        if (data.length > 0) {
          await db.collection(collectionName).insertMany(data);
          console.log(
            `✔️  Restored ${data.length} documents into ${collectionName}`
          );
        } else {
          console.log(`🫠  No data to restore in ${collectionName}`);
        }
      }

      // Close the connection after restoring
      mongoose.connection.close();
    });
  } catch (err) {
    console.error("Error restoring database:", err);
    mongoose.connection.close();
  }
}

// Run the restore function
restoreDatabase();
