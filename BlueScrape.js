//responsible for makes the request to bluesky and downloads images
const axios = require("axios");

//allows the user to input information in the terminal
const realine = require("node: readline/promises");

//Gives us access to the terminal input and output
const { stdin: input, stdout: output } = require("node:process");

//sends emails
const nodemailer = require("nodemailer");

//stores email loggin info
const credentials = require("./credentials.json");

//NOTE: bluesky itself provides structured json files that javascript cn work with.

/*creation of the terminal interface.
This displays the question in the terminal.
This also waits for the user to type an answer.*/
const rl = readline.createInterface({
  input,
  output,
});

//SETTING UP NODEMAILER, RAAAAAAAH
//The transporter is the object used to send emails
const transporter = nodemailer.createTransport({
  //"gmail", tells nodemailer that gmail is the email used.
  service: "gmail",
  //auth contains login information
  auth: {
    user: credentials.sender_email,
    pass: credentials.sender_password,
  },
});

// Now to create a funtion extract images from bluesky

/* The "extractImages" function accepts an argument called Embed.
An embed is the media content attached to a bluesky post.*/
function extractImages(embed) {
  //this if-statement checks if the post actually contains media info.
  //if there is none, it returns the empty array.
  if (!embed) return [];

  //An images array created to store said images.
  let images = [];

  /*
  Checks if embed.images is an array or not. 
  If it is, we add all those images to out image array.
  The three dots (...) is called a "spread operator".
  The Spread Operator takes individual elements from within
  an array and "spread" them into another array.
  */
 
  if (Array.isArray(embed.images)) {
    images.push(...embed.images);
  }

  if (embed.media) {
    images.push(...extractImages(embed.media));
  }

  return images;
}
