
const passport = require("passport");
const GoogleStrategy = require("passport-google-oauth20").Strategy;
const GitHubStrategy = require("passport-github2").Strategy;
const Student = require("../models/Student");

// ======================
// GOOGLE LOGIN
// ======================

passport.use(
 new GoogleStrategy(
{
    clientID: process.env.GOOGLE_CLIENT_ID,
    clientSecret: process.env.GOOGLE_CLIENT_SECRET,
    callbackURL: process.env.GOOGLE_CALLBACK_URL,
    passReqToCallback: true
},

async (req, accessToken, refreshToken, profile, done) => {
      try {

console.log("========== GOOGLE AUTH ==========");
console.log("AUTH MODE:", req.session.authMode);
        const googleEmail =
          profile.emails?.[0]?.value || "";

        console.log("EMAIL:", googleEmail);

        // Existing Google account
     let user = await Student.findOne({
    googleId: profile.id
});

if (user) {

    if (req.session.authMode === "signup") {

        console.log("SIGNUP -> GOOGLE ACCOUNT ALREADY EXISTS");

        return done(
            null,
            false,
            {
                message: "EMAIL_EXISTS"
            }
        );

    }

    console.log("LOGIN -> GOOGLE USER EXISTS");

    return done(null, user);

}

        // Existing email account
user = await Student.findOne({
    email: googleEmail
});

if (user) {

    if (req.session.authMode === "login") {

        console.log("LOGIN -> Existing Email");

        if (!user.googleId) {

            user.googleId = profile.id;
            user.provider = "google";

            await user.save();

        }

        return done(null, user);

    }

    if (req.session.authMode === "signup") {

        console.log("SIGNUP -> Email Already Exists");

        return done(
            null,
            false,
            {
                message: "EMAIL_EXISTS"
            }
        );

    }

}

// NEW: Prevent account creation from the Google Login page
if (req.session.authMode === "login") {

    console.log("LOGIN -> GOOGLE ACCOUNT NOT REGISTERED");

    return done(null, false, {
        message: "REGISTER_REQUIRED"
    });

}

        // Create new student
        const newUser = await Student.create({

          username: profile.displayName,

          email: googleEmail,

          password: "GOOGLE_AUTH",

          googleId: profile.id,

          provider: "google",

          rank: "Beginner",

          xp: 0

        });

        console.log("NEW USER CREATED");

        return done(null, newUser);

      }
      catch (error) {

        console.error(error);

        return done(error, false);

      }

    }

  )
);


 // ======================
 // GITHUB LOGIN
 // ======================

passport.use(
  new GitHubStrategy(
    {
      clientID: process.env.GITHUB_CLIENT_ID,
      clientSecret: process.env.GITHUB_CLIENT_SECRET,
      callbackURL: process.env.GITHUB_CALLBACK_URL,
      passReqToCallback: true,
      scope: ["user:email"]
    },

    async (req, accessToken, refreshToken, profile, done) => {
      try {

        console.log("========== GITHUB AUTH ==========");
        console.log("AUTH MODE:", req.session.authMode);

        // Retrieve GitHub email addresses
        const response = await fetch(
          "https://api.github.com/user/emails",
          {
            headers: {
              Authorization: `Bearer ${accessToken}`,
              Accept: "application/vnd.github+json"
            }
          }
        );

        if (!response.ok) {
          throw new Error("Failed to retrieve GitHub emails");
        }

        const githubEmails = await response.json();

        // Select verified primary email
        const primaryEmail = githubEmails.find(
          email => email.primary && email.verified
        );

        // If primary is unavailable, select another verified email
        const verifiedEmail = primaryEmail ||
          githubEmails.find(email => email.verified);

        const email = verifiedEmail?.email || "";

        console.log("GITHUB VERIFIED EMAIL:", email);

        // Prevent authentication if verified email is unavailable
        if (!email) {

          console.log("GITHUB -> VERIFIED EMAIL NOT AVAILABLE");

          return done(null, false, {
            message: "EMAIL_UNAVAILABLE"
          });

        }

        // Existing GitHub account
        let user = await Student.findOne({
          githubId: profile.id
        });

        if (user) {

          if (req.session.authMode === "signup") {

            console.log("SIGNUP -> GITHUB ACCOUNT ALREADY EXISTS");

            return done(null, false, {
              message: "EMAIL_EXISTS"
            });

          }

          console.log("LOGIN -> GITHUB USER EXISTS");

          return done(null, user);
        }

        // Existing email account
        user = await Student.findOne({
          email
        });

        if (user) {

          if (req.session.authMode === "login") {

            console.log("LOGIN -> EXISTING EMAIL");

            if (!user.githubId) {

              user.githubId = profile.id;
              user.provider = "github";

              await user.save();
            }

            return done(null, user);
          }

          if (req.session.authMode === "signup") {

            console.log("SIGNUP -> EMAIL ALREADY EXISTS");

            return done(null, false, {
              message: "EMAIL_EXISTS"
            });
          }
        }

        // Prevent account creation from the GitHub Login page
        if (req.session.authMode === "login") {

          console.log("LOGIN -> GITHUB ACCOUNT NOT REGISTERED");

          return done(null, false, {
            message: "REGISTER_REQUIRED"
          });

        }

        // Create new user
        const newUser = await Student.create({

          username: profile.username || profile.displayName,

          email,

          password: "GITHUB_AUTH",

          githubId: profile.id,

          provider: "github",

          rank: "Beginner",

          xp: 0

        });

        console.log("NEW GITHUB USER CREATED");

        return done(null, newUser);

      }
      catch (error) {

        console.error(error);

        return done(error, false);

      }

    }

  )
);

// ======================
// SESSION
// ======================

passport.serializeUser((user, done) => {

  done(null, user.id);

});

passport.deserializeUser(async (id, done) => {

  try {

    const user = await Student.findById(id);

    done(null, user);

  }
  catch (err) {

    done(err, null);

  }

});

module.exports = passport;
