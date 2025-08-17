const express = require("express");
const router = express.Router();
const postController = require("../controllers/postController");
const requireLogin = require("../middleware/requireLogin");
const multer = require("multer");

const storage = multer.diskStorage({
  destination: function (req, file, cb) {
    cb(null, "public/uploads/");
  },
  filename: function (req, file, cb) {
    cb(null, Date.now() + "-" + file.originalname);
  },
});
const upload = multer({ storage: storage });

router.post("/posts", requireLogin, postController.createPost);
router.put("/posts/:id", requireLogin, postController.updatePost);
router.delete("/posts/:id", requireLogin, postController.deletePost);
router.get("/search", postController.searchPosts);

router.post("/comments", postController.createComment);
router.get("/comments/:postId", postController.getComments);
router.delete("/comments/:id", requireLogin, postController.deleteComment);

router.post("/upload", requireLogin, upload.single("image"), (req, res) => {
  if (!req.file) {
    return res.status(400).send("Tidak ada file yang diunggah.");
  }
  const imageUrl = `/uploads/${req.file.filename}`;
  res.json({ url: imageUrl });
});

module.exports = router;
