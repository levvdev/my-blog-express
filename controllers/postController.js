const Post = require("../models/Post");
const Comment = require("../models/comment/Comment");
const { marked } = require("marked");

exports.getPosts = async (req, res) => {
  const postsPerPage = 5;
  const page = parseInt(req.query.page) || 1;
  const skip = (page - 1) * postsPerPage;

  try {
    const totalPosts = await Post.countDocuments();
    const posts = await Post.find()
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(postsPerPage);
    const totalPages = Math.ceil(totalPosts / postsPerPage);
    res.render("index", {
      posts,
      title: "My Awesome Blog",
      description: "Blog yang dibuat dari nol menggunakan Node.js dan Express.",
      isLoggedIn: !!req.session.userId,
      currentPage: page,
      totalPages,
    });
  } catch (err) {
    console.error(err);
    res.status(500).send("Gagal memuat halaman.");
  }
};

exports.getSinglePost = async (req, res) => {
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
};

exports.createPost = async (req, res) => {
  try {
    const { title, content, thumbnailUrl } = req.body;
    const newPost = new Post({ title, content, thumbnailUrl });
    await newPost.save();
    res.redirect("/admin");
  } catch (err) {
    console.error(err);
    res.status(400).send("Gagal membuat postingan.");
  }
};

exports.updatePost = async (req, res) => {
  try {
    const { title, content, thumbnailUrl } = req.body;
    const post = await Post.findByIdAndUpdate(
      req.params.id,
      { title, content, thumbnailUrl },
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
};

exports.deletePost = async (req, res) => {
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
};

exports.createComment = async (req, res) => {
  try {
    const { postId, author, content } = req.body;
    const newComment = new Comment({ postId, author, content });
    await newComment.save();
    res.redirect(`/posts/${postId}`);
  } catch (err) {
    console.error(err);
    res.status(400).send("Gagal mengirim komentar.");
  }
};

exports.getComments = async (req, res) => {
  try {
    const comments = await Comment.find({ postId: req.params.postId }).sort({
      createdAt: 1,
    });
    res.json(comments);
  } catch (err) {
    console.error(err);
    res.status(500).send("Gagal memuat komentar.");
  }
};

exports.deleteComment = async (req, res) => {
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
};

exports.searchPosts = async (req, res) => {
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
};
