<img width="2276" height="1280" alt="5a4e78d806614548f9d9a028f5693e2c" src="https://github.com/user-attachments/assets/2192adf6-100e-47c3-b312-e2c6b6d6690d" />
<img width="1280" height="1707" alt="5d45e12757f73f69ff614551d83cad6b" src="https://github.com/user-attachments/assets/62246e2f-cead-4dfd-ad88-3d0698655e26" />
<img width="1280" height="1707" alt="11218fc8e1afaaf5126c0f8ea83ff4ea" src="https://github.com/user-attachments/assets/2109ae5c-77b1-48e1-b02c-8f7fd012a899" />


# Final Project — Audio-Reactive VJ & Projection Mapping

## What did I make?

For my final project, I made a VJ system with three projection screens. I wanted different visual elements to react to different parts of the music.

On the two side screens, I made moving moiré patterns with the text "We Did It." In the middle, I made a matrix of shrinking squares and an ASCII eye. The squares pop out when there is a strong bass beat. The eye can blink, look left and right, and change its pupil size. I also added moving lines around the edges of all three screens.

## What did I learn?

### Moiré Pattern and the Moving Wave

I made the moiré pattern by placing two layers of lines with different spaces between them on top of each other. Each line is actually made of many small rectangles. I used `sin()` to change the x position of each rectangle based on its y position. In this way, many small rectangles form a curved line.

The most interesting part is how I made the moving wave. I created a point that moves from the left side of the screen to the right side. Then I calculated the distance between each line and this moving point. The closer a line is to the point, the more it bends. Lines that are far away from the point are not affected.

I also used `cos()` to make the amount of bending change smoothly based on the distance. As the point moves across the screen, different lines bend and return to their original shapes. This creates the feeling of a wave moving through the whole pattern.

To connect this effect to music, I compare the high-frequency energy of the current frame with that of the previous frame. If the difference is bigger than a number I set, a new wave starts.

### Text Mask

Another important thing I learned is how to use pixel data to create a text mask.

First, I used `createGraphics()` to create a separate canvas that is not shown on the main screen. I drew white text on a black background. Then I used `loadPixels()` to read the color data of this canvas.

I learned that every pixel has four values: R, G, B, and A. Since my text mask is black and white, I only need to read the R value. A black pixel gives me 0, and a white pixel gives me 255. By dividing this number by 255, I get a value between 0 and 1.

When I draw the small rectangles that form the moiré lines, I check the pixel value at the same position on the hidden canvas. If the position is inside the text, I make the rectangle wider and brighter. If it is outside the text, I make it thinner and darker.

So I am not directly drawing the text on my final screen. Instead, I am using the text as data to control the thickness and opacity of the lines. The text itself is made visible through the moiré pattern.

## What was the biggest challenge?

The hardest part was detecting the specific sounds I wanted. I spent a lot of time changing frequency ranges, adjusting numbers, and checking the sound data in the console.

I realized that a sound that feels very sharp to my ears does not always have a very high frequency. I tried several different ways to detect these sounds, but they did not always work as I expected.

I also found that the overall volume of my music did not change much in my program, even when the melody was changing. So I learned another method: comparing the shape of the frequency data between two frames. This gave me more active data to control the bending of the moiré lines and the size of the pupil.

I spent a lot of time testing, failing, changing numbers, and testing again. Through this process, I learned much more about how sound can become data, and how data can become visual movement.

**And finally... WE DID IT!**

https://github.com/user-attachments/assets/3590fce5-b44e-4e69-9052-48a4e765fa40


https://github.com/user-attachments/assets/99678f4b-68df-4835-bb34-ede95d1ddf81


https://github.com/user-attachments/assets/972cb462-fb7d-4932-9aed-3ff434403784


https://github.com/user-attachments/assets/15f454cb-9fc3-49ff-aabf-c5608470e4d5



https://github.com/user-attachments/assets/12d1aefe-e78b-4271-b795-fb10a25fd943

