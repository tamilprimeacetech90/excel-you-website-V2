require("dotenv").config();

console.log("🚀 INDEX FILE STARTED");

process.on("uncaughtException", (err) => {
    console.error("UNCAUGHT EXCEPTION:", err);
});

process.on("unhandledRejection", (err) => {
    console.error("UNHANDLED REJECTION:", err);
});

const express = require("express");
const path = require("path");
const session = require("express-session");
const MongoStore = require("connect-mongo").default;
const dotenv = require("dotenv");
const bcrypt = require("bcrypt");
const passport = require("passport");
require("./config/passport");

dotenv.config();

const Admin = require("./models/Admin");
const connectDB = require("./config/db");

const adminRoutes = require("./routes/adminRoutes");
const contentRoutes = require("./routes/contentRoutes");
const uploadRoutes = require("./routes/uploadRoutes");
const subjectRoutes = require("./routes/subjectRoutes");
const studentRoute = require("./routes/studentRoute");
const authRoutes = require("./routes/authRoutes");
const passwordResetRoute = require("./routes/passwordResetRoute");
const adaptiveRoutes = require("./routes/adaptiveRoutes");


const app = express();



// =====================
// 🔐 TRUST PROXY
// =====================
app.set("trust proxy", 1);


// =====================
// 🔐 BODY PARSER
// =====================
app.use(express.urlencoded({
    extended: true
}));

app.use(express.json());


// =====================
// 📁 STATIC FILES
// =====================
app.use(
    express.static(
        path.join(__dirname, "public")
    )
);

app.use(
    "/uploads",
    express.static(
        path.join(__dirname, "public/uploads")
    )
);


// =====================
// 🔐 SESSION SETUP
// =====================
app.use(
    session({

        secret:
            process.env.SESSION_SECRET ||
            "Tamilprimeacetech@2026!",

        resave: false,

        saveUninitialized: false,

        store: MongoStore.create({

            mongoUrl:
                process.env.MONGO_URI,

            collectionName:
                "sessions"

        }),

      cookie: {

    maxAge: 1000 * 60 * 60 * 24,

    httpOnly: true,

    secure: process.env.NODE_ENV === "production",

    sameSite: "lax"

}

    })
);
app.use(passport.initialize());
app.use(passport.session());
app.use("/auth", authRoutes);

// =====================
// 📤 UPLOAD ROUTES
// =====================
app.use(
    "/api/upload",
    uploadRoutes
);


// =====================
// 🔗 API ROUTES
// =====================
app.use(
    "/api/admin",
    adminRoutes
);

app.use(
    "/api",
    contentRoutes
);



app.use("/api", subjectRoutes);
app.use(
    "/api/student",
    studentRoute
);

// =====================
// 🔐 PASSWORD RESET ROUTES
// =====================

app.use(
    "/api/student",
    passwordResetRoute
);



// =====================
// ADAPTIVE LAYOUT ROUTES
// =====================

app.use(
    "/api/adaptive",
    adaptiveRoutes
);


// =====================
// 🌍 WEBSITE PAGES
// =====================

// HOME
app.get("/", (req, res) => {

    res.sendFile(
        path.join(
            __dirname,
            "public",
            "index.html"
        )
    );

});


// ABOUT
app.get("/about", (req, res) => {

    res.sendFile(
        path.join(
            __dirname,
            "public",
            "about.html"
        )
    );

});


// CONTACT
app.get("/contact", (req, res) => {

    res.sendFile(
        path.join(
            __dirname,
            "public",
            "contact.html"
        )
    );

});


// STUDENT
app.get("/student", (req, res) => {

    res.sendFile(
        path.join(
            __dirname,
            "public",
            "student.html"
        )
    );

});


// LOGIN PAGE
app.get("/login", (req, res) => {

    res.sendFile(
        path.join(
            __dirname,
            "public",
            "Login.html"
        )
    );

});


// =====================
// 🔐 LOGIN HANDLER
// =====================
app.post("/login", async (req, res) => {

    try {

        const {
            username,
            password
        } = req.body;

        if (!username || !password) {

            return res.send(
                "❌ Username and password required"
            );

        }

        // FIND ADMIN
        const admin =
            await Admin.findOne({
                username
            });

        if (!admin) {

            return res.send(
                "❌ Invalid username or password"
            );

        }

        // CHECK PASSWORD
        const isMatch =
            await bcrypt.compare(
                password,
                admin.password
            );

        if (!isMatch) {

            return res.send(
                "❌ Invalid username or password"
            );

        }

        // SAVE SESSION
        req.session.adminId =
            admin._id;

        req.session.save((err) => {

            if (err) {

                console.error(
                    "❌ SESSION SAVE ERROR:",
                    err
                );

                return res
                    .status(500)
                    .send("Session Error");

            }

            console.log(
                "✅ LOGIN SUCCESS"
            );

            return res.redirect(
                "/api/admin"
            );

        });

    } catch (err) {

        console.error(
            "❌ LOGIN ERROR:",
            err
        );

        res.status(500)
            .send("Server Error");

    }

});


// =====================
// 🚪 LOGOUT
// =====================
app.get("/logout", (req, res) => {

    req.session.destroy(() => {

        res.clearCookie(
            "connect.sid"
        );

        res.redirect("/login");

    });

});


// =====================
// 👤 CURRENT STUDENT API
// =====================
console.log("✅ CURRENT USER ROUTE REGISTERED");
app.get("/api/current-user", (req, res) => {
  if (!req.isAuthenticated()) {
    return res.status(401).json({ loggedIn: false });
  }
  res.json({
    loggedIn: true,
    user: {
      id: req.user._id,
      username: req.user.username,
      email: req.user.email,
      provider: req.user.provider
    }
  });
});


// =====================
// TEST ROUTE
// =====================
app.get("/test", (req, res) => {
    res.send("TEST OK");
});
// =====================
// ❌ 404 PAGE
// =====================
app.use((req, res) => {

    res.status(404).send(`
        <h1>404 - Page Not Found</h1>
        <a href="/">Go Home</a>
    `);

});


// =====================
// 🚀 START SERVER
// =====================
const PORT = process.env.PORT || 3000;

(async () => {

    try {

        // CONNECT DATABASE
        await connectDB();

        console.log(
            "✅ MongoDB Connected"
        );

        // START SERVER
        app.listen(PORT, "0.0.0.0", () => {

            console.log(
                `🚀 Server running on port ${PORT}`
            );

        });

    } catch (err) {

        console.error(
            "❌ FAILED TO START:",
            err
        );

    }

})();