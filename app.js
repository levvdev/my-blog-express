require("dotenv").config();

const express = require("express");
const mongoose = require("mongoose");
const bodyParser = require("body-parser");
const methodOverride = require("method-override");
const path = require("path");
const session = require("express-session");
const bcrypt = require("bcrypt");
const { marked } = require("marked");
const { SitemapStream } = require("sitemap");
const { Readable } = require("stream");
const multer = require("multer");

const Post = require("./models/Post");
const User = require("./models/user/User");
const Comment = require("./models/comment/Comment");

const app = express();
const port = process.env.PORT || 3000;

// Konfigurasi Multer
const storage = multer.diskStorage({
  destination: function (req, file, cb) {
    cb(null, "public/uploads/");
  },
  filename: function (req, file, cb) {
    cb(null, Date.now() + "-" + file.originalname);
  },
});
const upload = multer({ storage: storage });

// Konfigurasi EJS sebagai view engine dan path ke views
app.set("view engine", "ejs");
app.set("views", path.join(__dirname, "views"));

// Middleware
app.use(bodyParser.urlencoded({ extended: true }));
app.use(bodyParser.json());
app.use(methodOverride("_method"));
app.use(express.static(path.join(__dirname, "public")));
app.use(
  session({
    secret: process.env.SESSION_SECRET,
    resave: false,
    saveUninitialized: true,
    cookie: { maxAge: null },
  })
);

const requireLogin = (req, res, next) => {
  if (req.session.userId) {
    next();
  } else {
    res.redirect("/login");
  }
};

// --- RUTE API (BACKEND LOGIC) ---
app.post("/api/upload", requireLogin, upload.single("image"), (req, res) => {
  if (!req.file) {
    return res.status(400).send("Tidak ada file yang diunggah.");
  }
  const imageUrl = `/uploads/${req.file.filename}`;
  res.json({ url: imageUrl });
});

app.post("/api/posts", requireLogin, async (req, res) => {
  try {
    const { title, content, thumbnailUrl, author, authorBio } = req.body;
    const newPost = new Post({
      title,
      content,
      thumbnailUrl,
      author,
      authorBio,
    });
    await newPost.save();
    res.redirect("/admin");
  } catch (err) {
    console.error(err);
    res.status(400).send("Gagal membuat postingan.");
  }
});

app.put("/api/posts/:id", requireLogin, async (req, res) => {
  try {
    const { title, content, thumbnailUrl, author, authorBio } = req.body;
    const post = await Post.findByIdAndUpdate(
      req.params.id,
      { title, content, thumbnailUrl, author, authorBio },
      { new: true }
    );
    if (!post) {
      return res.status(404).send("Postingan tidak ditemukan.");
    }
    res.redirect("/admin");
  } catch (err) {
    console.error(err);
    res.status(500).send("Gagal memperbarui postingan.");
  }
});

app.delete("/api/posts/:id", requireLogin, async (req, res) => {
  try {
    const post = await Post.findByIdAndDelete(req.params.id);
    if (!post) {
      return res.status(404).send("Postingan tidak ditemukan.");
    }
    res.redirect("/admin");
  } catch (err) {
    console.error(err);
    res.status(500).send("Gagal menghapus postingan.");
  }
});

app.post("/api/comments", async (req, res) => {
  try {
    const { postId, author, content } = req.body;
    const newComment = new Comment({ postId, author, content });
    await newComment.save();
    res.redirect(`/posts/${postId}`);
  } catch (err) {
    console.error(err);
    res.status(400).send("Gagal mengirim komentar.");
  }
});

app.get("/api/comments/:postId", async (req, res) => {
  try {
    const comments = await Comment.find({ postId: req.params.postId }).sort({
      createdAt: 1,
    });
    res.json(comments);
  } catch (err) {
    console.error(err);
    res.status(500).send("Gagal memuat komentar.");
  }
});

app.delete("/api/comments/:id", requireLogin, async (req, res) => {
  try {
    const comment = await Comment.findByIdAndDelete(req.params.id);
    if (!comment) {
      return res.status(404).send("Komentar tidak ditemukan.");
    }
    res.redirect("back");
  } catch (err) {
    console.error(err);
    res.status(500).send("Gagal menghapus komentar.");
  }
});

app.get("/sitemap.xml", async (req, res) => {
  try {
    const posts = await Post.find({});
    const links = posts.map((post) => ({
      url: `/posts/${post._id}`,
      changefreq: "daily",
      priority: 0.8,
    }));

    const defaultLinks = [
      { url: "/", changefreq: "daily", priority: 1.0 },
      { url: "/about", changefreq: "weekly", priority: 0.5 },
      { url: "/contact", changefreq: "weekly", priority: 0.5 },
      { url: "/admin", changefreq: "monthly", priority: 0.1 },
    ];

    const allLinks = defaultLinks.concat(links);
    const stream = new SitemapStream({ hostname: "http://localhost:3000" });
    res.setHeader("Content-Type", "application/xml");
    stream.pipe(res);

    for (const link of allLinks) {
      stream.write(link);
    }

    stream.end();
  } catch (err) {
    console.error(err);
    res.status(500).end();
  }
});

// --- RUTE PUBLIK (FRONTEND LOGIC) ---
app.get("/", async (req, res) => {
  try {
    const posts = await Post.find().sort({ createdAt: -1 });
    res.render("index", {
      posts: posts,
      title: "My Awesome Blog",
      description: "Blog yang dibuat dari nol menggunakan Node.js dan Express.",
      isLoggedIn: !!req.session.userId,
    });
  } catch (err) {
    console.error(err);
    res.status(500).send("Gagal memuat halaman.");
  }
});

app.get("/posts/:id", async (req, res) => {
  try {
    const post = await Post.findById(req.params.id);
    if (!post) {
      return res.status(404).send("Postingan tidak ditemukan.");
    }
    const htmlContent = marked.parse(post.content);
    const metaDescription = post.content.substring(0, 150) + "...";
    const postUrl = `${req.protocol}://${req.get("host")}/posts/${post._id}`;

    const sourcePage = req.query.source === "admin" ? "admin" : "home";

    res.render("post", {
      post: post,
      htmlContent: htmlContent,
      metaDescription: metaDescription,
      isLoggedIn: !!req.session.userId,
      postUrl: postUrl,
      sourcePage: sourcePage,
    });
  } catch (err) {
    console.error(err);
    res.status(500).send("Gagal memuat postingan.");
  }
});

app.get("/api/search", async (req, res) => {
  try {
    const query = req.query.q;
    if (!query) {
      return res.json([]);
    }

    const posts = await Post.find({
      $or: [
        { title: { $regex: query, $options: "i" } },
        { content: { $regex: query, $options: "i" } },
      ],
    }).sort({ createdAt: -1 });

    res.json(posts);
  } catch (err) {
    console.error(err);
    res.status(500).send("Gagal mencari postingan.");
  }
});

// BARU: Tambahkan rute ini untuk halaman statis
app.get("/download", (req, res) => {
  res.render("download", {
    title: "Download",
    description: "Halaman untuk mengunduh aplikasi.",
  });
});

app.get("/lainnya", (req, res) => {
  res.render("lainnya", {
    title: "Lainnya",
    description: "Informasi tambahan.",
  });
});

app.get("/about", (req, res) => {
  res.render("about", {
    title: "Tentang Kami",
    description: "Tentang blog yang dibuat dari nol.",
    isLoggedIn: !!req.session.userId,
  });
});

app.get("/contact", (req, res) => {
  res.render("contact", {
    title: "Hubungi Kami",
    description: "Informasi kontak untuk blog ini.",
    isLoggedIn: !!req.session.userId,
  });
});

// --- RUTE AUTENTIKASI ---
app.get("/login", (req, res) => {
  res.render("auth/login");
});

app.post("/login", async (req, res) => {
  const { username, password, rememberMe } = req.body;
  try {
    const user = await User.findOne({ username });
    if (!user) {
      return res.render("auth/login", {
        error: "Username atau password salah.",
      });
    }
    const isMatch = await bcrypt.compare(password, user.password);
    if (!isMatch) {
      return res.render("auth/login", {
        error: "Username atau password salah.",
      });
    }
    req.session.userId = user._id;

    if (rememberMe) {
      req.session.cookie.maxAge = 7 * 24 * 60 * 60 * 1000;
    } else {
      req.session.cookie.maxAge = null;
    }

    res.redirect("/admin");
  } catch (err) {
    console.error(err);
    res.status(500).send("Terjadi kesalahan.");
  }
});

app.get("/logout", (req, res) => {
  req.session.destroy();
  res.redirect("/login");
});

// --- RUTE ADMIN (FRONTEND LOGIC) ---
app.get("/admin", requireLogin, async (req, res) => {
  try {
    const posts = await Post.find().sort({ createdAt: -1 });
    res.render("admin/index", {
      posts: posts,
      title: "Admin Dashboard",
      description: "Kelola postingan blog.",
    });
  } catch (err) {
    console.error(err);
    res.status(500).send("Gagal memuat halaman admin.");
  }
});

app.get("/admin/new", requireLogin, (req, res) => {
  res.render("admin/new", {
    title: "Buat Postingan Baru",
    description: "Tambahkan postingan blog baru.",
  });
});

app.get("/admin/edit/:id", requireLogin, async (req, res) => {
  try {
    const post = await Post.findById(req.params.id);
    if (!post) {
      return res.status(404).send("Postingan tidak ditemukan.");
    }
    res.render("admin/edit", {
      post: post,
      title: "Edit Postingan",
      description: "Edit postingan blog.",
    });
  } catch (err) {
    console.error(err);
    res.status(500).send("Gagal memuat halaman edit.");
  }
});

// BARU: Halaman 404
app.use((req, res, next) => {
  res
    .status(404)
    .render("404", {
      title: "Halaman Tidak Ditemukan",
      description: "Halaman yang Anda cari tidak ada.",
    });
});

// BARU: Middleware untuk penanganan error 500
app.use((err, req, res, next) => {
  console.error(err.stack);
  res
    .status(500)
    .render("500", {
      title: "Kesalahan Server",
      description: "Terjadi kesalahan internal di server.",
    });
});

// Mulai server
mongoose
  .connect(process.env.MONGO_URI)
  .then(() => {
    console.log("Terkoneksi ke MongoDB");
    app.listen(port, () => {
      console.log(`Server berjalan di http://localhost:${port}`);
    });
  })
  .catch((err) => console.error("Gagal terkoneksi ke MongoDB:", err));
