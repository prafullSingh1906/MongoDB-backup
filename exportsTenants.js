const mongoose = require("mongoose");
const { EJSON } = require("bson"); // Use BSON from the bson package
require("dotenv").config();
const fs = require("fs");
const path = require("path");

// Backup all databases
const backupAllTenants = async () => {
  try {
    const DB_URI = process.env.EXPORT_DB_URL;
    const { connection } = await mongoose.connect(DB_URI);

    const admin = connection.db.admin();

    // List all databases
    const { databases } = await admin.listDatabases();
    console.log(databases);

    // Disconnect the initial connection
    await mongoose.disconnect();

    for (const { name } of databases) {
      // Skip system databases
      if (["admin", "local", "config"].includes(name)) continue;

      const mongoURI = `${DB_URI}/${name}`;

      // Get the current date in YYYY-MM-DD format
      const date = new Date().toISOString().split("T")[0];
      const backupPath = path.join(
        __dirname,
        "TenantBackups",
        `${name}_${date}`
      );

      // Create the backup directory if it doesn't exist
      if (!fs.existsSync(backupPath)) {
        fs.mkdirSync(backupPath, { recursive: true });
      }

      // Use createConnection to connect to each database separately
      const dbConnection = mongoose.createConnection(mongoURI);

      dbConnection.once("open", async () => {
        console.log(`Connected to database: ${name}`);

        // List all collections in the database
        const collections = await dbConnection.db.listCollections().toArray();

        for (const collection of collections) {
          const collectionName = collection.name;

          // Fetch all data from the collection
          const data = await dbConnection
            .collection(collectionName)
            .find({})
            .toArray();

          const bsonData = EJSON.stringify(data, { relaxed: false });

          // Write the BSON data to a file for each collection
          const filePath = path.join(backupPath, `${collectionName}.bson`);
          fs.writeFileSync(filePath, bsonData);

          console.log(
            `✔️  Exported collection: ${collectionName} to ${filePath}`
          );
        }

        // Close the connection after exporting
        dbConnection.close();
      });

      dbConnection.on("error", (err) => {
        console.error(`Error connecting to database ${name}:`, err);
      });
    }
  } catch (error) {
    console.error("Error:", error);
    mongoose.disconnect();
  }
};

// backupAllTenants();
