# Week 12 Reflection – Teachable Machine

For this project, I trained a sound model using Teachable Machine. I created different sound classes, cheering and applause, and trained the model to recognize them. I wanted to create a visual system that could react to people's sounds. When the model recognizes cheering, the whole screen starts shaking. When it recognizes clapping, colorful confetti and small flowers fall from the top of the screen. I also created a continuously rotating, semi-transparent white 3D cube in the center, with a black background.

One of the most important things I learned was how a classifier works. At first, I did not really understand how the model could recognize different sounds or how the labels were connected to my visual effects. I used to think that the label was just a name given to the sound. Now I understand that the classifier receives sound input and compares it with the patterns it learned during training. It then returns an array of predictions, with labels and confidence scores. The confidence score tells us how confident the model is about its prediction.

For example, if the model recognizes clapping, it may return a result like "Clapping" with a confidence score of 0.92. In my code, I use results[0].label to get the label and results[0].confidence to get the confidence score. Then, I use if() statements to check whether the label is "Clapping" and whether the confidence score is high enough. If both conditions are true, the program triggers the confetti and flower animations. This helped me understand how the trained model connects to my own code. The model does not directly create animations. It only gives information, and I decide what to do with that information.

Another important thing I learned was how to organize many small visual elements using arrays and objects. Before this project, I did not really understand how to manage hundreds of individual shapes. For example, I used an array called confetti to store all the confetti pieces. Each piece is an object with its own position, size, speed, color, and rotation. I used a for loop to create many pieces and push() to add each new object into the array.

I also learned that creating an animation and updating an animation are two different things. One function creates the confetti, while another function updates its position and draws it on the screen. Every frame, the program changes each piece's position, rotation, and movement. When a piece falls outside the screen, I use splice() to remove it from the array. This prevents the program from keeping too many objects that are no longer visible.

I used a similar method to create the flowers. Instead of using flower images, I learned how to combine simple shapes to create one flower. I used five small ellipses as petals and one circle as the center. I used sin() and cos() to calculate the positions of the petals and arrange them around the center. I found it interesting that I could create a more complex visual object by combining very simple shapes.

I also learned how to create a screen-shaking effect. Instead of moving every object separately, I used random() and translate() to move the whole drawing area. I used millis() to calculate how much time had passed since the cheering sound was detected, and map() to make the shaking gradually become weaker. This helped me understand how time and movement can work together to create an animation.

I also learned more about 3D drawing with WEBGL. I used box() to create the cube, rotateX() and rotateY() to make it rotate, and fill() and stroke() to control its transparency and outline.

Overall, this project helped me understand the connection between machine learning and creative coding much better. I learned that I can use a trained model as an input, use JavaScript conditions to make decisions, and use arrays, objects, loops, and drawing functions to create different visual responses.

I also started thinking about how I can combine this project with my previous music VJ project. In the future, I want the visuals to react not only to music, but also to people's interactions. For example, the cube could react to the bass, while cheering and clapping could trigger different visual surprises. I want to create an interactive visual environment where music and people's actions become part of the same experience.

## Understanding the Data

At first, I found it difficult to understand what a dataset actually contained. I thought a database might be something more complicated than a table. I also wondered how a table on a website could become an API.

Through this process, I started to understand the differences between a database, a dataset, an API, and JSON. A dataset is a collection of related information. An API is a way for my code to request that information from another website or server. JSON is one format used to organize and return the data.

I explored two sources: The Squirrel Census and iNaturalist. The Squirrel Census has interesting information about squirrels, including their locations, fur colors, and behaviors. However, its Central Park survey mainly contains historical observations from 2018. It is useful for studying a specific survey, but it is not suitable for finding recent observations every day. So I became more interested in iNaturalist because people continue to upload new observations. It provides information such as species names, observation dates, geographic coordinates, photos, and sometimes descriptions. One important thing I learned is that I should not try to understand every field in a dataset at once. Instead, I should first ask a few basic questions:

- What does one row represent?
- Which fields tell me where something happened?
- Which fields tell me when it happened?
- Which fields tell me what species was observed?
- Which fields describe its behavior or other details?

Once I started asking these questions, the data became much easier to understand.

## Learning How to Read and Use an API

At first, I did not understand what happened when I called `loadJSON()`. I was confused about why there were two `function()` parameters inside it. I eventually learned about callbacks [Thank for our weekly LLM]. The first function is called when the data loads successfully, and the second one handles errors. The data downloaded from the server is passed into the first function as a parameter. Compared with `async/await`, they are two different ways to handle asynchronous operations. They both help us deal with something that takes time, such as downloading information from the internet / uploading a song.

## Understanding GeoJSON

One of my biggest difficulties was importing the boundaries of New York City. I discovered that geographic information can have different geometry types, such as `Polygon` and `MultiPolygon`. These are not special JavaScript functions. They are string values provided by the GeoJSON data itself. I used `if` and `else if` to check the geometry type. A Polygon can be drawn directly, while a MultiPolygon contains multiple separate polygons, so I needed a `for` loop to draw them one by one.

Another important part was converting geographic coordinates into p5.js canvas coordinates. I learned that longitude controls the horizontal position (X), while latitude controls the vertical position (Y). Since geographic maps and the p5.js canvas have opposite vertical directions, I had to reverse the range in the `map()` function when converting latitude.


## Small Functions and Things I Learned

During this process, I learned several functions that I had not fully understood before.

- **`toFixed(2)`**: Keeps two decimal places when displaying a number. I used it to make longitude and latitude labels shorter and easier to read. I also learned that it returns a string, not a number.

- **`padStart(2, "0")`**: Adds a zero at the beginning when a string has fewer than two characters. I used it to format dates, such as changing `4` into `04`, so the date could follow the `YYYY-MM-DD` format.

- **`Number()`**: Converts a value into a number, which is important when using coordinates in mathematical calculations.

- **`Number.isFinite()`**: Checks whether a value is a valid, finite number.

- **`continue`**: Skips the current item in a loop and moves to the next one.

I also learned to use `console.log()` much more often. Instead of guessing why something was not working, I started checking the actual data in the browser console. This helped me discover the API response structure, check the number of observations, and find the correct coordinate fields.

## What Am I Trying to Illustrate, Reveal, or Argue For?

I mainly want to illustrate where squirrels have recently been observed in New York City. I am not trying to show the actual population of squirrels or track the exact movement of one individual squirrel. Each dot represents one observation record, not necessarily one unique animal. What I want to reveal is the presence and distribution of urban wildlife around us. Squirrels are part of the city, but we often see them as ordinary background animals without paying much attention to where they live, when they appear, or what they are doing.

By turning observation records into a map, I hope to make these small pieces of information easier to see and explore. So if I am doing further documenting of them I know where exactly I should go. Cuz' it simplifies the original data visually.

## Am I Working With Existing Data or Refashioning It?

I am using data that already exists on iNaturalist. I am not collecting all the observations myself or building a new database. However, I am refashioning the existing data into a different form. I want the map to request the latest observations every time the page is opened, rather than showing a fixed collection of old records.

## Final Thoughts

This process was much more difficult than I expected. But each problem helped me understand another part of the process. I learned that reading and understanding the data is just as important as writing the drawing code. But when I finally see the real squirrel observations appear on my map. It made the connection between data and the physical world feel much more real to me.