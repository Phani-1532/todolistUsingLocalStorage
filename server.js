const express = require('express');
const { MongoClient, ObjectId } = require('mongodb');
const cors = require('cors');
require('dotenv').config();

const app = express();
app.use(cors());
app.use(express.json());

// Serve static files from the root directory
app.use(express.static('.'));

const uri = process.env.MONGO_URI;
const client = new MongoClient(uri);

let db;

async function connectDB() {
    try {
        await client.connect();
        db = client.db(process.env.DB_NAME);
        console.log("Successfully connected to MongoDB.");
    } catch (err) {
        console.error("Failed to connect to MongoDB", err);
        process.exit(1);
    }
}

function setupRoutes() {
    // API endpoint to get all tasks
    app.get('/api/tasks', async (req, res) => {
        try {
            const tasksCollection = db.collection('tasks');
            const tasks = await tasksCollection.find({}).sort({ _id: 1 }).toArray();
            res.json(tasks);
        } catch (err) {
            console.error('Failed to fetch tasks:', err);
            res.status(500).json({ error: 'Failed to fetch tasks' });
        }
    });

    // API endpoint to add a new task
    app.post('/api/tasks', async (req, res) => {
        const { task, due_date, priority } = req.body;
        if (!task) {
            return res.status(400).json({ error: 'Task content cannot be empty' });
        }
        const dueDateValue = due_date || null; // Store as NULL if empty

        const newTaskDocument = {
            task,
            due_date: dueDateValue,
            priority: priority || 'Medium',
            completed: false,
            created_at: new Date()
        };

        try {
            const tasksCollection = db.collection('tasks');
            const result = await tasksCollection.insertOne(newTaskDocument);
            // MongoDB returns the document with an _id field after insertion
            res.status(201).json({ ...newTaskDocument, _id: result.insertedId });
        } catch (err) {
            console.error('Failed to add task:', err);
            res.status(500).json({ error: 'Failed to add task' });
        }
    });

    // API endpoint to delete a task
    app.delete('/api/tasks/:id', async (req, res) => {
        const { id } = req.params;
        try {
            if (!ObjectId.isValid(id)) {
                return res.status(400).json({ error: 'Invalid task ID format' });
            }
            const tasksCollection = db.collection('tasks');
            const result = await tasksCollection.deleteOne({ _id: new ObjectId(id) });

            if (result.deletedCount === 0) {
                return res.status(404).json({ error: 'Task not found' });
            }
            res.status(204).send(); // 204 No Content for successful deletion
        } catch (err) {
            console.error('Failed to delete task:', err);
            res.status(500).json({ error: 'Failed to delete task' });
        }
    });

    // API endpoint to update a task (for editing text and marking as complete)
    app.put('/api/tasks/:id', async (req, res) => {
        const { id } = req.params;
        const { task, completed, due_date, priority } = req.body;

        // Basic validation
        if (task === undefined && completed === undefined && due_date === undefined && priority === undefined) {
            return res.status(400).json({ error: 'No update data provided (task, completed, due_date, or priority).' });
        }

        try {
            if (!ObjectId.isValid(id)) {
                return res.status(400).json({ error: 'Invalid task ID format' });
            }

            const tasksCollection = db.collection('tasks');
            const updateDoc = { $set: {} };

            if (task !== undefined) updateDoc.$set.task = task;
            if (completed !== undefined) updateDoc.$set.completed = completed;
            if (priority !== undefined) updateDoc.$set.priority = priority;
            // Allow setting due_date to null
            if (due_date !== undefined) updateDoc.$set.due_date = due_date || null;

            const result = await tasksCollection.findOneAndUpdate(
                { _id: new ObjectId(id) },
                updateDoc,
                { returnDocument: 'after' } // This option returns the document *after* the update
            );

            if (!result) {
                return res.status(404).json({ error: 'Task not found' });
            }
            res.json(result);
        } catch (err) {
            console.error('Failed to update task:', err);
            res.status(500).json({ error: 'Failed to update task' });
        }
    });
}

const PORT = 3000;

connectDB().then(() => {
    setupRoutes(); // Setup API routes only after DB is connected
    app.listen(PORT, () => {
        console.log(`Server is running on http://localhost:${PORT}`);
    });
});
