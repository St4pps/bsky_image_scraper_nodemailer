//responsible for makes the request to bluesky and downloads images
const axios = require("axios");

//allows the user to input information in the terminal
const readline = require("node:readline/promises");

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

  //handles nested media embeds like qouted posts.
  if (embed.media) {
    images.push(...extractImages(embed.media));
  }


  //returns images
  return images;
}

//main function
async function getImages() {
try{
  //asks for a bluesky username and puts it in handle
  const handle = await rl.question(
    'Enter bluesky username(Example: name.bsky.social):'
  );
  
  const imageLimit = Number(await rl.question(
    'Enter the maximum number of images: '
  ));

  if(!Number.isInteger(imageLimit) || imageLimit <= 0){
    console.log("Please enter a positive interger.")
    return;
  }
  //requests post from bluesky using the public bsky api host
  const response = await axios.get(
    'https://public.api.bsky.app/xrpc/app.bsky.feed.getAuthorFeed',
    {
      //parameters
      params:{
        //specifices whos post we want and removes spaces in the username with trim
        actor:handle.trim(),
        //specifies the only content we want from the post is media
        filter:'posts_with_media',
        //requests up to 100 posts
        limit:100
      }
    }
  );

  //GETTING POSTS

  //stores returned data feed
  const posts = response.data.feed; 

  //finding the images

  //creates an empty array 
  const imageURLs = []; 

  //cycles through every post
  posts.forEach(item => {

    //calls the "extractImages" function.
    //Extracts the image from the post's embed information
    const images = extractImages(item.post.embed);

    //loops through the extracted images
    images.forEach(image =>{
      //checks for full sized image URL
      if(image.fullsize){
        //Stores the image URL and its alternative text.
        imageURLs.push({
          url:image.fullsize,
          alt:image.alt || 'Bluesky image'
        });
      }
    });
  });
  
   //prevents sending email with no attachment.
    if(imageURLs.length === 0){
      console.log("No images found for this account")
      return; 
    }

  //Downloading the images

  //"promise" waits until all image downloads are complete so multiple images can be downloaded at the same time
  const attachments = await Promise.all(
    // ".map" Goes through every image URL and starts downloading it.
    imageURLs.slice(0, imageLimit).map(async(image,index)=>{
      //"axios.get(images.url)" makes a request to the image URL.
      const res = await axios.get(image.url,{
        //downloads the binary image data
        responseType: 'arraybuffer',
        //times out after 15 seconds
        timeout:15000
      })
      
      //retrieves the image content type from the HTTP response to determine the file extension
      const contentType = res.headers['content-type'] || '';

      const extension = contentType.includes('png')
      ? 'png'
      :contentType.includes('webp')
      ? 'webp'
      : 'jpg';

  //Email attachment

  
  return {
    //name of attachment
    filename:`bluesky-image-${index + 1}.${extension}`,
    //image data thats converted into a Node.js Buffer.
    content: Buffer.from(res.data),
    //tells the email what kind of file it is.
    contentType: contentType.split(';')[0] || 'image/jpeg'
  };
  
   })
  );

  //Maximum attachment size (17 MB)
  const maxSize = 17 * 1024 * 1024

  let totalSize = 0; 
  const limitedAttachments = []; 

  // Checks the size of each attachment
for (let i = 0; i < attachments.length; i++) {

  const imageSize = attachments[i].content.length;

  if (totalSize + imageSize > maxSize) {
    console.log("Email size limit reached.");
    break;
  }

  limitedAttachments.push(attachments[i]);
  totalSize += imageSize;
}

if (limitedAttachments.length === 0) {
  console.log("No images fit within the size limit.");
  return;
}


  //Sending the Email

  //"attachments" tells nodemailer to attach all images we have downloaded
  const mailOptions = {
    from: credentials.from || credentials.sender_email,
    to:credentials.to,
    subject:'images from bluesky',
    html:`
    <h2>Bluesky Images</h2>
    <p>Found ${imageURLs.length} images from @${handle}.</p>
<p>Attached ${limitedAttachments.length} images.</p>
    `,
    attachments: limitedAttachments
  }
  
  await transporter.sendMail(mailOptions)

  console.log("Email has been sent successfully.")

  
}catch (error){
  console.error("Something went wrong:", error.message);
}finally{
  rl.close(); 
}
}
getImages();
