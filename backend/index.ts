import express, { Request, Response } from 'express';
import cors from 'cors';
import { Pool } from 'pg';

const app = express();
app.use(cors());
app.use(express.json());
export const pool = new Pool({
    user: 'postgres',
    host: 'localhost',
    database: 'kurs',
    password: '',
    port: 5432,
});

const REC_QUERY = `
    WITH user_fav_cats AS (
        SELECT c.category, COUNT(*) * 10 as weight 
        FROM favorites f 
        JOIN content c ON f.content_id = c.id 
        WHERE f.user_id = $1 
        GROUP BY c.category
    )
    SELECT c.*, COALESCE(ufc.weight, 0) as relevance
    FROM content c
    LEFT JOIN user_fav_cats ufc ON c.category = ufc.category
    WHERE c.id NOT IN (SELECT content_id FROM view_history WHERE user_id = $1)
    ORDER BY relevance DESC, c.id ASC LIMIT 10
`;
app.get('/api/recommendations/:userId', async (req, res) => {
    try {
        const result = await pool.query(REC_QUERY, [req.params.userId]);
        res.json(result.rows);
    } catch (err) { res.status(500).json(err); }
});
app.get('/api/content', async (req, res) => {
    const result = await pool.query('SELECT * FROM content ORDER BY id DESC');
    res.json(result.rows);
});
app.get('/api/content/:id', async (req, res) => {
    const result = await pool.query('SELECT * FROM content WHERE id = $1', [req.params.id]);
    res.json(result.rows[0]);
});
app.get('/api/similar/:id', async (req, res) => {
    const movie = await pool.query('SELECT category FROM content WHERE id = $1', [req.params.id]);
    const result = await pool.query(
        'SELECT * FROM content WHERE category = $1 AND id != $2 LIMIT 4',
        [movie.rows[0]?.category, req.params.id]
    );
    res.json(result.rows);
});
app.get('/api/watch-later/:userId', async (req, res) => {
    const result = await pool.query(
        'SELECT c.* FROM content c JOIN watch_later w ON c.id = w.content_id WHERE w.user_id = $1',
        [req.params.userId]
    );
    res.json(result.rows);
});

app.post('/api/watch-later', async (req, res) => {
    const { userId, contentId } = req.body;
    await pool.query('INSERT INTO watch_later (user_id, content_id) VALUES ($1, $2) ON CONFLICT DO NOTHING', [userId, contentId]);
    res.json({ success: true });
});
app.get('/api/favorites/:userId', async (req, res) => {
    const result = await pool.query(
        'SELECT c.* FROM content c JOIN favorites f ON c.id = f.content_id WHERE f.user_id = $1',
        [req.params.userId]
    );
    res.json(result.rows);
});

app.post('/api/favorites', async (req, res) => {
    const { userId, contentId } = req.body;
    try {
        await pool.query('INSERT INTO favorites (user_id, content_id) VALUES ($1, $2) ON CONFLICT DO NOTHING', [userId, contentId]);
        res.json({ success: true });
    } catch (e) { res.status(500).json(e); }
});

app.delete('/api/favorites/:userId/:contentId', async (req, res) => {
    await pool.query('DELETE FROM favorites WHERE user_id = $1 AND content_id = $2', [req.params.userId, req.params.contentId]);
    res.json({ success: true });
});
app.post('/api/watch', async (req, res) => {
    const { userId, contentId } = req.body;
    await pool.query('INSERT INTO view_history (user_id, content_id) VALUES ($1, $2) ON CONFLICT DO NOTHING', [userId, contentId]);
    res.json({ success: true });
});

app.listen(3001, () => console.log('🚀 Server started on http://localhost:3001'));
app.get('/api/users/:id', async (req, res) => {
    const result = await pool.query('SELECT * FROM users WHERE id = $1', [req.params.id]);
    res.json(result.rows[0]);
});

app.post('/api/content', async (req, res) => {
    const { title, category, image_url, description, role } = req.body;
    if (role !== 'admin') return res.status(403).json({ error: "Нет прав" });

    try {
        await pool.query(
            'INSERT INTO content (title, category, image_url, description) VALUES ($1, $2, $3, $4)',
            [title, category, image_url, description]
        );
        res.json({ success: true });
    } catch (err) {
        res.status(500).json(err);
    }
});