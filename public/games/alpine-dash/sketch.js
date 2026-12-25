let trex;
let floor;
let bg;
let coin;
let obstacles = [];
let platforms = [];
let snowflakes = [];
let copyflakes = [];
let shields = [];
let spikeObstacles = [];
let gameSpeed = 8;
let isGameOver = false;
let speedMultiplier = 1;
let coinCount = 0;
let coins = [];
let shieldOn = false;
let distance;

function setup() {
  createCanvas(600, 400);
  bg = loadImage('assets/SkiMount.png');
  coin = loadImage('assets/coin.png');
  trex = new TRex();
  distance = 0;
  floor = new Sprite();
  floor.y = height - 3;
  floor.w = width;
  floor.h = 20;
  floor.stroke = 'black';
  floor.strokeWeight = 2;
  floor.collider = 'static';
  floor.color = 'white';
}

function draw() {
  background(bg);
  
  textSize(16);
  fill(0);
  text('Distance: ' + distance.toFixed(0), 10, 20); 
  
  if(isGameOver){
    for (let snowflake of snowflakes) {
      snowflake.show();
      snowflake.update();
    }

    for (let snowflakeC of copyflakes) {
      snowflakeC.show();
      snowflakeC.update();
    }   
  }

  // Draw and update platforms
  for (let platform of platforms) {
    platform.show();
    platform.update();

    if (trex.hitsPlatform(platform)) {
      // If the player hits a platform, adjust the player's position
      trex.y = platform.y - 40; // Adjust the value based on your player's height
      trex.velocity = 0; // Stop the player's vertical velocity
      if(keyIsDown(32)) {
        trex.jump();
      }
    }
  }

  // Draw and update shields
  for (let shield of shields) {
    shield.show();
    shield.update();

    // Check for collision with the player
    if (trex.hitsShield(shield)) {
      trex.activateShield();
      shields.splice(shields.indexOf(shield), 1); // Remove the shield after the player collects it
    }
  }

  if (!isGameOver) {
    trex.show();
    trex.update();

    if (frameCount % 10 === 0) {
      for (let i = 0; i < 1; i++) {
        snowflakes.push(new Snowflake());
      }
    }

    if (frameCount % 30 === 0) {
      for (let i = 0; i < 2; i++) {
        copyflakes.push(new SnowflakeCopy());
      }
    }

    if (frameCount % 60 === 0) {
      if (random() > 0.5) {
        obstacles.push(new Obstacle());
      } else {
        obstacles.push(new TripleObstacle());
      }
    }
    
    if (frameCount % 215 === 0 && spikeObstacles.length <= 1) {
      spikeObstacles.push(new SpikeObstacle());
    }

    if (frameCount % 40 === 0) {
      platforms.push(new Platform());
    }

    if (frameCount % 360 === 0 && shieldOn === false) {
      shields.push(new Shield());
    }
    
    if (frameCount % 60 === 0) {
      coins.push(new Coin());
    }
    
    for (let snowflake of snowflakes) {
      snowflake.show();
      snowflake.update();
    }

    for (let snowflakeC of copyflakes) {
      snowflakeC.show();
      snowflakeC.update();
    }
    
    for (let coin of coins) {
      coin.show();
      coin.update();

      if (trex.hitsCoin(coin)) {
        coins.splice(coins.indexOf(coin), 1);
        coinCount++;
      }
    }

    // Draw and update obstacles
    for (let obstacle of obstacles) {
      if (obstacle instanceof Obstacle) {
        obstacle.show();
        obstacle.update();

        if (trex.hits(obstacle)) {
          //if (shieldOn === false) {
            gameOver();
          // } else {
          //   trex.deactivateShield();
          // }
        } else {
          trex.deactivateShield();
        }
      } else if (obstacle instanceof TripleObstacle) {
        obstacle.show();
        obstacle.update();

        if (trex.hitsTripleObstacle(obstacle)) {
          //if (shieldOn === false) {
            gameOver();
          // } else {
          //   trex.deactivateShield();
          // }
        } else {
          trex.deactivateShield();
        }
      }
    }
    
    for (let spikeObstacle of spikeObstacles) {
      spikeObstacle.show();
      spikeObstacle.update();

      if (trex.hitSpike(spikeObstacle)) {
        // if (shieldOn === false) {
          gameOver();
        // } else {
        //   trex.deactivateShield();
        // }
      } else {
        trex.deactivateShield();
      }
    }

    // Remove offscreen obstacles
    for (let i = obstacles.length - 1; i >= 0; i--) {
      if (obstacles[i].offscreen()) {
        obstacles.splice(i, 1);
      }
    }
    
    for (let i = spikeObstacles.length - 1; i >= 0; i--) {
      if (spikeObstacles[i].offscreen()) {
        spikeObstacles.splice(i, 1);
      }
    }

    // Increase the game speed gradually over time
    gameSpeed += 0.003; //0.005

    // Limit the game speed to a reasonable maximum value
    gameSpeed = min(gameSpeed, 20);
    distance += gameSpeed;
  } else {
    textSize(50);
    fill(0);
    text('Game Over', width / 2 - 150, height / 2 - 150);
    textSize(30);
    text('Distance: ' + distance.toFixed(0) + ' meters', width / 2 - 250, height / 2 - 100);
    text('Coins: ' + coinCount, width / 2 + 100, height / 2 - 100);
    if(coinCount === 0){
      coinCount = 1;
    }
    text('Total Points: ' + (coinCount * distance.toFixed(0)), width / 2 - 150, height / 2 - 50);
  }
}

function keyPressed() {
  if (key === ' ' && !isGameOver) {
    trex.jump();
  } else if (key === 's' && !isGameOver) {
    trex.duck();
  } else if (key === 'r' && isGameOver) {
    restartGame();
  }
}

function keyReleased() {
  if (!keyIsDown(83) && !isGameOver) {
    trex.standUp();
  }
}

function gameOver() {
  isGameOver = true;
}

function restartGame() {
  isGameOver = false;
  trex = new TRex();
  obstacles = [];
  platforms = [];
  snowflakes = [];
  copyflakes = [];
  shields = [];
  spikeObstacles = [];
  gameSpeed = 8;
  distance = 0;
  coinCount = 0;
  coins = [];
}

class TRex {
  constructor() {
    this.y = 0;
    this.x = 50;
    this.velocity = 0;
    this.gravity = 0.7;
    this.isOnPlatform = false;
    this.shieldActive = false;
    this.legBend = -45;
  }

  jump() {
    if (this.y === height - 50) {
      this.velocity = -12;
      this.isOnPlatform = false;
    } else if (this.isOnPlatform) {
      this.y = this.y - 50;
      this.velocity = -12;
      this.isOnPlatform = false;
    }
  }
  
  duck() {
    if (!this.isDucking /*&& this.y === height - 50*/) {
      this.isDucking = true;
      this.originalHeight = 40; // Remember the original height
      this.y += 40; // Duck down by reducing the height
    }
  }

  standUp() {
    if (this.isDucking) {
      this.y -= 20;
      this.isDucking = false;
      //this.y -= 20; // Stand up by restoring the original height
    }
  }


 show() {  
   if (this.isDucking) {
      // Body while ducking
      
      stroke(0);
      strokeWeight(2);
     
      fill(0, 255, 0);
      rect(this.x + 5, this.y + 15, 20, 20);
     
      fill(255, 220, 177);
      ellipse(this.x + 15, this.y + 15, 15, 15);
     
      fill(0); // Dark grey color for the helmet
      arc(this.x + 15, this.y + 10, 15 , 5, PI, 0, CHORD);
     
      //fill(0, 255, 0);
      //rect(this.x, this.y + 15, 20, 20);
      // Skis (horizontal legs) while ducking
      fill(0, 255, 0);
      rect(this.x, this.y + 30, 40, 5);
    } else {
      // Head
      fill(255, 220, 177); // Red color
      stroke(0);
      strokeWeight(2);
      ellipse(this.x + 15, this.y - 10, 15, 15);

      fill(0); // Dark grey color for the helmet
      arc(this.x + 15, this.y - 15, 15 , 5, PI, 0, CHORD);

      // Body
      fill(0, 255, 0); // Green color
      rect(this.x + 5, this.y , 20, 20);

      fill(0)
      rect(this.x + 10, this.y + 15, 10, 20)

      // Skis (horizontal legs)
      fill(0, 255, 0); // Blue color
      rect(this.x, this.y + 30, 40, 5);
    }
  }
  

  update() {
    this.velocity += this.gravity;
    this.y += this.velocity;
    
    if (!this.isOnPlatform && this.legBend < 0) {
      this.legBend += 3;
    }
    if (this.y > height - 50) {
      this.y = height - 50;
      this.velocity = 0;
    }
  }

  hits(obstacle) {
    if(shieldOn === true){
      //this.deactivateShield();
      return false;
    }
    
    if (
      this.x < obstacle.x + obstacle.radius * 2 &&
      this.x + 30 > obstacle.x &&
      this.y < obstacle.y + obstacle.radius * 2 &&
      this.y + 40 > obstacle.y
    ) {
      return true;
    }

    return false;
  }

  hitsPlatform(platform) {
    if (
      this.y + 40 >= platform.y &&
      this.y <= platform.y + platform.height &&
      this.x + 30 >= platform.x &&
      this.x <= platform.x + platform.width
    ) {
      this.isOnPlatform = true;
      return true;
    }

    this.isOnPlatform = false;
    return false;
  }

  hitsTripleObstacle(tripleObstacle) {
    if(shieldOn === true){
      //this.deactivateShield();
      return false;
    }
    
    for (let obstacle of tripleObstacle.obstacles) {
      if (this.hits(obstacle)) {
        return true;
      }
    }
    return false;
  }

  hitsShield(shield) {
    const playerCenterX = this.x + 15; // Assuming player width is 30
    const playerCenterY = this.y + 20; // Assuming player height is 40
    const shieldCenterX = shield.x;
    const shieldCenterY = shield.y;
    const distanceX = abs(playerCenterX - shieldCenterX);
    const distanceY = abs(playerCenterY - shieldCenterY);

    if (distanceX < (shield.size / 2 + 15) && distanceY < (shield.size / 2 + 20)) {
      gameSpeed = 8;
      speedMultiplier = 1;
      return true;
    }

    return false;
  }

  activateShield() {
    shieldOn = true;
    this.shieldActive = true;
  }

  deactivateShield() {
    shieldOn = false;
    this.shieldActive = false;
  }
  
  hitSpike(spike) {
    if(shieldOn === true){
      //this.deactivateShield();
      return false;
    }
    
    if(this.isDucking)
    {
      let playerWidth = this.isDucking ? 20 : 30; // Adjusted width when ducking
      let playerHeight = this.isDucking ? 20 : 40; // Adjusted height when ducking

      const playerLeft = this.x;
      const playerRight = this.x + playerWidth;
      const playerTop = this.y;
      const playerBottom = this.y + playerHeight;

      const spikeLeft = spike.x - spike.size / 2;
      const spikeRight = spike.x + spike.size / 2;
      const spikeTop = spike.y - spike.size / 2;
      const spikeBottom = spike.y + spike.size / 2;

      // Check for overlap
      if (
        playerLeft < spikeRight &&
        playerRight > spikeLeft &&
        playerTop < spikeBottom &&
        playerBottom > spikeTop
      ) {
        // Check for overlap with individual spikes (triangles)
        for (let i = 0; i < 4; i++) {
          const spikeX = spike.x;
          const spikeY = spike.y;
          const spikeSize = spike.size;

          const spikeVerticesX = [
            spikeX - spikeSize / 2,
            spikeX + spikeSize / 2,
            spikeX,
          ];

          const spikeVerticesY = [
            spikeY - spikeSize / 2 - spike.spikeLength,
            spikeY - spikeSize / 2 - spike.spikeLength,
            spikeY - spikeSize / 2,
          ];

          // Check for overlap with each spike triangle
          if (
            this.pointInTriangle(playerLeft, playerTop, spikeVerticesX, spikeVerticesY) ||
            this.pointInTriangle(playerRight, playerTop, spikeVerticesX, spikeVerticesY) ||
            this.pointInTriangle(playerLeft, playerBottom, spikeVerticesX, spikeVerticesY)
          ) {
            return true;
          }
        }
    }
      return false;
    } else {
      const playerLeft = this.x;
      const playerRight = this.x + 30; // Assuming player width is 30
      const playerTop = this.y;
      const playerBottom = this.y + 40; // Assuming player height is 40

      const spikeLeft = spike.x;
      const spikeRight = spike.x + spike.size; // Assuming the spike has a size property
      const spikeTop = spike.y;
      const spikeBottom = spike.y + spike.size; // Assuming the spike has a size property

      // Check for overlap
      if (
        playerLeft < spikeRight &&
        playerRight > spikeLeft &&
        playerTop < spikeBottom &&
        playerBottom > spikeTop
      ) {
        return true;
      }

      return false;
    }
  }
  
  pointInTriangle(px, py, x, y) {
    const d1 = this.sign(px, py, x[0], y[0], x[1], y[1]) < 0.0;
    const d2 = this.sign(px, py, x[1], y[1], x[2], y[2]) < 0.0;
    const d3 = this.sign(px, py, x[2], y[2], x[0], y[0]) < 0.0;
    const hasNeg = d1 || d2 || d3;
    const hasPos = d1 || !d2 || d3;

    return !(hasNeg && hasPos);
  }

    // Helper method to calculate the sign of the area of a triangle
    sign(px, py, x1, y1, x2, y2) {
      return (px - x2) * (y1 - y2) - (x1 - x2) * (py - y2);
    }
  
    hitsCoin(coin) {
    if (
      this.x < coin.x + coin.size &&
      this.x + 30 > coin.x &&
      this.y < coin.y + coin.size &&
      this.y + 40 > coin.y
    ) {
      return true;
    }

    return false;
  }
}

class Obstacle {
  constructor() {
    this.x = width;
    this.y = height - 30;
    this.radius = 10;
    this.speed = gameSpeed;
  }

  show() {
    fill(139, 69, 19);
    ellipse(this.x + this.radius, this.y + this.radius, this.radius * 2.5, this.radius * 2.5);
    fill(180, 133, 92);
    ellipse(this.x + this.radius, this.y + this.radius, this.radius * 1.5, this.radius * 1.5); 
  }

  update() {
    this.x -= this.speed;
  }

  offscreen() {
    return this.x < -this.radius;
  }
}

class TripleObstacle {
  constructor() {
    this.obstacles = [
      new Obstacle(),
      new Obstacle(),
      new Obstacle(),
    ];
    this.spacing = 23;
    this.speed = gameSpeed;

    for (let i = 0; i < this.obstacles.length; i++) {
      this.obstacles[i].x += i * this.spacing;
    }
  }

  show() {
    for (let obstacle of this.obstacles) {
      obstacle.show();
    }
  }

  update() {
    for (let obstacle of this.obstacles) {
      obstacle.x -= this.speed;
    }
  }

  offscreen() {
    return this.obstacles[2].offscreen();
  }
}

class Snowflake {
  constructor() {
    this.x = width;
    this.y = random(height);
    this.size = random(2, 9);
    this.speed = 10;
  }

  show() {
    fill(255);
    ellipse(this.x, this.y, this.size, this.size);
  }

  update() {
    this.x -= this.speed;

    if (this.x < 0) {
      this.x = width;
      this.y = random(height);
    }
  }
}

class SnowflakeCopy {
  constructor() {
    this.x = width;
    this.y = random(height);
    this.size = random(2, 7);
    this.speed = 8;
  }

  show() {
    fill(230);
    ellipse(this.x, this.y, this.size, this.size);
  }

  update() {
    this.x -= this.speed;

    if (this.x < 0) {
      this.x = width;
      this.y = random(height);
    }
  }
}

class Platform {
  constructor() {
    this.x = width;
    this.y = random(10, height + 400);
    this.width = 130;
    this.height = 10;
    this.speed = gameSpeed;
  }

  show() {
    fill(100, 100, 100);
    stroke(0);
    strokeWeight(2);
    rect(this.x, this.y + 5, 7, 15);
    rect(this.x + 40, this.y + 5, 7, 15);
    rect(this.x + 80, this.y + 5, 7, 15);
    rect(this.x + 120, this.y + 5, 7, 15);
    rect(this.x, this.y, this.width, this.height);
  }

  update() {
    this.x -= this.speed;
  }
}

class Shield {
  constructor() {
    this.x = width;
    this.y = random(height);
    this.size = 30;
    this.speed = gameSpeed;
  }

  show() {
    stroke(0);
    strokeWeight(0.5);
    fill(0, 0, 255); // Blue color for the shield
    ellipse(this.x, this.y, this.size, this.size);
    
    fill(173, 216, 230); // Set the fill color to white
    //noStroke(); // Remove the outline
    
    const arrowWidth = this.size / 3; // Width of each arrow
    const arrowHeight = this.size / 2; // Height of each arrow

    // Draw the first arrow
    triangle(
      this.x - arrowWidth / 2 + 12, this.y - arrowHeight / 2,
      this.x - arrowWidth / 2 + 12, this.y + arrowHeight / 2,
      this.x - 3 * arrowWidth / 2 + 12, this.y
    );

    rect(this.x - 7, this.y - 7, 4, 14);
  }

  update() {
    this.x -= this.speed;

    if (this.x < 0) {
      this.x = width;
      this.y = random(height);
    }
  }
}

class SpikeObstacle {
  constructor() {
    this.size = 20;
    this.spikeLength = 10;
    this.speed = gameSpeed;
    this.minGap = 150; // Adjust the minimum gap between spikes
    this.lastSpikeY = random(height - 20, height - 500);
    this.reset();
  }

  reset() {
    this.x = width;
    this.y = random(height - 20, height - 500);
    
    // Ensure minimum gap between spikes
    while (abs(this.y - this.lastSpikeY) < this.minGap) {
      this.y = random(height - 20, height - 500);
    }

    this.lastSpikeY = this.y;
  }

  show() {
    fill(0); // Black color for the spike ball
    ellipse(this.x, this.y, this.size, this.size);

    // Draw spikes
    fill(0); // White color for the spikes
    noStroke();

    // Top spike
    triangle(
      this.x - this.spikeLength / 2, this.y - this.size / 2,
      this.x + this.spikeLength / 2, this.y - this.size / 2,
      this.x, this.y - this.size / 2 - this.spikeLength
    );

    // Bottom spike
    triangle(
      this.x - this.spikeLength / 2, this.y + this.size / 2,
      this.x + this.spikeLength / 2, this.y + this.size / 2,
      this.x, this.y + this.size / 2 + this.spikeLength
    );

    // Left spike
    triangle(
      this.x - this.size / 2, this.y - this.spikeLength / 2,
      this.x - this.size / 2, this.y + this.spikeLength / 2,
      this.x - this.size / 2 - this.spikeLength, this.y
    );

    // Right spike
    triangle(
      this.x + this.size / 2, this.y - this.spikeLength / 2,
      this.x + this.size / 2, this.y + this.spikeLength / 2,
      this.x + this.size / 2 + this.spikeLength, this.y
    );
  }

  update() {
    this.x -= this.speed;

    if (this.x < 0) {
      this.reset();
    }
  }

  offscreen() {
    return this.x < -this.size;
  }
}

class Coin {
  constructor() {
    this.x = width;
    this.y = random(height);
    this.size = 20;
    this.speed = gameSpeed;
  }

  show() {
    fill(255, 255, 0); // Yellow color for the coin
    stroke(0);
    strokeWeight(2);
    ellipse(this.x, this.y, this.size, this.size);
  }

  update() {
    this.x -= this.speed;

    if (this.x < 0) {
      this.x = width;
      this.y = random(height);
    }
  }
}
