const express = require("express");
const router = express.Router();
const postController = require("../controllers/postController");
const authController = require("../controllers/authController");
const requireLogin = require("../middleware/requireLogin");
const Post = require("../models/Post");

router.get("/", postController.getPosts);
router.get("/posts/:id", postController.getSinglePost);
router.get("/about", (req, res) => {
  res.render("about", {
    title: "Tentang Kami",
    description: "Tentang blog yang dibuat dari nol.",
    isLoggedIn: !!req.session.userId,
  });
});
router.get("/contact", (req, res) => {
  res.render("contact", {
    title: "Hubungi Kami",
    description: "Informasi kontak untuk blog ini.",
    isLoggedIn: !!req.session.userId,
  });
});

router.get("/admin", requireLogin, async (req, res) => {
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
router.get("/admin/new", requireLogin, (req, res) => {
  res.render("admin/new", {
    title: "Buat Postingan Baru",
    description: "Tambahkan postingan blog baru.",
  });
});
router.get("/admin/edit/:id", requireLogin, async (req, res) => {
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

router.get("/login", authController.getLogin);
router.post("/login", authController.postLogin);
router.get("/logout", authController.logout);

module.exports = router;
