const User = require("../models/user/User");
const bcrypt = require("bcrypt");

exports.getLogin = (req, res) => {
  res.render("auth/login");
};

exports.postLogin = async (req, res) => {
  const { username, password } = req.body;
  const rememberMe = req.body.rememberMe === "on";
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
};

exports.logout = (req, res) => {
  req.session.destroy();
  res.redirect("/login");
};
