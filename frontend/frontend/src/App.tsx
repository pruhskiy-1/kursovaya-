import { BrowserRouter as Router, Routes, Route, Link, useParams } from 'react-router-dom';
import { useEffect, useState } from 'react';
import axios from 'axios';

interface Movie {
    id: number;
    title: string;
    category: string;
    image_url: string;
    description: string;
}

interface User {
    id: number;
    name: string;
    email: string;
    role: 'user' | 'admin';
}

const USER_ID = 1;

const getUnique = (movies: Movie[]) => {
    const seen = new Set();
    return movies.filter(m => {
        const t = m.title.toLowerCase().trim();
        return seen.has(t) ? false : seen.add(t);
    });
};

const MovieCard = ({ movie }: { movie: Movie }) => (
    <Link to={`/movie/${movie.id}`} className="movie-card-link">
        <div className="movie-card">
            <div className="image-container">
                <img
                    src={movie.image_url}
                    alt={movie.title}
                    onError={(e) => e.currentTarget.src = `https://placehold.co/400x600/1a1a1a/white?text=${encodeURIComponent(movie.title)}`}
                />
            </div>
            <div className="info">
                <div className="cat">{movie.category}</div>
                <div className="title">{movie.title}</div>
            </div>
        </div>
    </Link>
);

const HomePage = () => {
    const [recs, setRecs] = useState<Movie[]>([]);
    const [all, setAll] = useState<Movie[]>([]);
    const [later, setLater] = useState<Movie[]>([]);
    const [search, setSearch] = useState('');

    useEffect(() => {
        axios.get(`http://localhost:3001/api/recommendations/${USER_ID}`).then(res => setRecs(getUnique(res.data)));
        axios.get(`http://localhost:3001/api/content`).then(res => setAll(getUnique(res.data)));
        axios.get(`http://localhost:3001/api/watch-later/${USER_ID}`).then(res => setLater(getUnique(res.data)));
    }, []);

    const recTitles = new Set(recs.map(m => m.title));
    const laterTitles = new Set(later.map(m => m.title));

    const filtered = all.filter(m => {
        const matchesSearch = m.title.toLowerCase().includes(search.toLowerCase()) ||
            m.category.toLowerCase().includes(search.toLowerCase());
        if (!search) return !recTitles.has(m.title) && !laterTitles.has(m.title);
        return matchesSearch;
    });

    return (
        <div className="main-layout">
            <div className="content-area">
                <div className="search-container">
                    <input placeholder="Поиск фильма или жанра..." value={search} onChange={e => setSearch(e.target.value)} />
                </div>
                {!search && later.length > 0 && <section className="section"><h2>✔ Буду смотреть</h2><div className="movie-grid">{later.map(m => <MovieCard key={m.id} movie={m} />)}</div></section>}
                {!search && recs.length > 0 && <section className="section"><h2>Специально для вас</h2><div className="movie-grid">{recs.map(m => <MovieCard key={m.id} movie={m} />)}</div></section>}
                <section className="section"><h2>Каталог</h2><div className="movie-grid">{filtered.map(m => <MovieCard key={m.id} movie={m} />)}</div></section>
            </div>
            <div className="sidebar">
                <h3>Жанры</h3>
                {['Sci-Fi', 'Action', 'Horror', 'Animation', 'Drama'].map(t => (
                    <div key={t} className={`tag ${search === t ? 'active' : ''}`} onClick={() => setSearch(t === search ? '' : t)}>{t}</div>
                ))}
            </div>
        </div>
    );
};

const MovieDetail = () => {
    const { id } = useParams();
    const [m, setM] = useState<Movie | null>(null);
    const [sim, setSim] = useState<Movie[]>([]);
    const [isFav, setIsFav] = useState(false);

    useEffect(() => {
        const nid = Number(id);
        axios.get(`http://localhost:3001/api/content/${nid}`).then(res => setM(res.data));
        axios.get(`http://localhost:3001/api/similar/${nid}`).then(res => setSim(getUnique(res.data)));
        axios.post(`http://localhost:3001/api/watch`, { userId: USER_ID, contentId: nid }).catch(() => {});
        axios.get(`http://localhost:3001/api/favorites/${USER_ID}`).then(res => setIsFav(res.data.some((x: any) => x.id === nid)));
        window.scrollTo(0, 0);
    }, [id]);

    const toggleFav = () => {
        const nid = Number(id);
        if (isFav) axios.delete(`http://localhost:3001/api/favorites/${USER_ID}/${nid}`).catch(() => {});
        else axios.post(`http://localhost:3001/api/favorites`, { userId: USER_ID, contentId: nid }).catch(() => {});
        setIsFav(!isFav);
    };

    if (!m) return null;
    return (
        <div className="detail-page">
            <Link to="/" className="back-link">← Вернуться</Link>
            <div className="detail-header">
                <img src={m.image_url} alt={m.title} className="detail-poster" />
                <div className="detail-info">
                    <h1>{m.title}</h1>
                    <div className="genre-badge">{m.category}</div>
                    <p className="description">{m.description || "Описание скоро появится."}</p>
                    <div className="actions">
                        <button className="btn-watch">Смотреть</button>
                        <button className="btn-later" onClick={() => axios.post(`http://localhost:3001/api/watch-later`, {userId: USER_ID, contentId: m.id})}>+ Буду смотреть</button>
                        <button className="btn-later" style={{color: isFav ? '#f50d1a' : 'white'}} onClick={toggleFav}>{isFav ? '❤️ В избранном' : '🤍 В избранное'}</button>
                    </div>
                </div>
            </div>
            <h2 className="section-title" style={{marginTop: '50px'}}>Похожее кино</h2>
            <div className="movie-grid">{sim.map(x => <MovieCard key={x.id} movie={x} />)}</div>
        </div>
    );
};

const FavoritesPage = () => {
    const [favs, setFavs] = useState<Movie[]>([]);
    useEffect(() => { axios.get(`http://localhost:3001/api/favorites/${USER_ID}`).then(res => setFavs(getUnique(res.data))); }, []);
    return (
        <div className="main-layout"><div className="content-area"><h1 className="section-title">❤️ Избранное</h1><div className="movie-grid">{favs.map(m => <MovieCard key={m.id} movie={m} />)}</div></div></div>
    );
};

const ProfilePage = () => {
    const [user, setUser] = useState<User | null>(null);
    useEffect(() => { axios.get(`http://localhost:3001/api/users/${USER_ID}`).then(res => setUser(res.data)); }, []);
    if (!user) return null;
    return (
        <div className="main-layout"><div className="content-area"><h1 className="section-title">Мой профиль</h1><div className="sidebar" style={{width: '100%'}}><h2>{user.name}</h2><p>Email: {user.email}</p><p>Роль: <b style={{color: '#f50d1a'}}>{user.role}</b></p></div></div></div>
    );
};

const AdminPage = ({ role }: { role: string }) => {
    const [f, setF] = useState({ title: '', category: 'Action', image_url: '', description: '' });
    if (role !== 'admin') return <div className="main-layout"><h1>Доступ запрещен</h1></div>;
    const send = async (e: any) => {
        e.preventDefault();
        await axios.post('http://localhost:3001/api/content', { ...f, role });
        alert('Добавлено!');
        setF({ title: '', category: 'Action', image_url: '', description: '' });
    };
    return (
        <div className="main-layout"><div className="content-area"><h1 className="section-title">Добавить фильм</h1>
            <form onSubmit={send} className="sidebar" style={{width: '100%', display: 'flex', flexDirection: 'column', gap: '10px'}}>
                <input placeholder="Название" value={f.title} onChange={e => setF({...f, title: e.target.value})} required className="search-container" style={{marginBottom:0}} />
                <input placeholder="URL картинки" value={f.image_url} onChange={e => setF({...f, image_url: e.target.value})} required className="search-container" style={{marginBottom:0}} />
                <textarea placeholder="Описание" value={f.description} onChange={e => setF({...f, description: e.target.value})} className="search-container" style={{height: '100px'}} />
                <button type="submit" className="btn-watch">Опубликовать</button>
            </form>
        </div></div>
    );
};

export default function App() {
    const [user, setUser] = useState<User | null>(null);

    useEffect(() => {
        axios.get(`http://localhost:3001/api/users/${USER_ID}`).then(res => setUser(res.data));
    }, []);

    return (
        <Router>
            <div className="app-container">
                <header className="navbar">
                    <Link to="/" className="logo">КИНОПОИСК-TS</Link>
                    <div className="nav-links">
                        {user?.role === 'admin' && <Link to="/admin" style={{color: '#f50d1a', marginRight: '20px', textDecoration: 'none', fontWeight: 'bold'}}>Админ</Link>}
                        <Link to="/favorites" style={{color: 'white', marginRight: '20px', textDecoration: 'none'}}>Избранное</Link>
                        <Link to="/profile" style={{color: 'white', textDecoration: 'none'}}>Профиль</Link>
                    </div>
                </header>
                <Routes>
                    <Route path="/" element={<HomePage />} />
                    <Route path="/movie/:id" element={<MovieDetail />} />
                    <Route path="/favorites" element={<FavoritesPage />} />
                    <Route path="/profile" element={<ProfilePage />} />
                    <Route path="/admin" element={<AdminPage role={user?.role || 'user'} />} />
                </Routes>
            </div>
        </Router>
    );
}