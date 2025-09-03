import { useEffect, useRef, useState } from "react";
import { Application, Sprite, Assets, Graphics, Text, Circle, Container } from "pixi.js";
import CoinEffect from "../components/CoinEffect";
import FlopEffect from "./FlopEffect";

const BirdShooting = () => {
  const gameRef = useRef(null);
  const appRef = useRef(null);
  const [balance, setBalance] = useState(0);
  const [hits, setHits] = useState(0);
  const [timeLeft, setTimeLeft] = useState(0);
  const [inRound, setInRound] = useState(false);
  const [debugInfo, setDebugInfo] = useState("Initializing...");
  const [assetsLoaded, setAssetsLoaded] = useState(false);
  const [coinEffects, setCoinEffects] = useState([]);
  const [flopEffect, setFlopEffect] = useState([]);

  const BIRDS = [
    { key: "sparrow", payout: 5, src: "/sparrow.png", weight: 40, scale: 0.2, color: 0x888888, speed: 8, flopChance: 0.5 },
    { key: "pigeon", payout: 10, src: "/pigeon.png", weight: 35, scale: 0.2, color: 0x555555, speed: 7, flopChance: 0.3 },
    { key: "eagle", payout: 50, src: "/eagle.png", weight: 10, scale: 0.3, color: 0xffff00, speed: 10, flopChance: 0.2 },
    { key: "phoenix", payout: 100, src: "/phoenix.png", weight: 2, scale: 0.4, color: 0xffff00, speed: 20, flopChance: 0.05 },
  ];

  const backgroundSrc = "/background.png"; // Set your background image path

  const pickBird = () => {
    const total = BIRDS.reduce((s, b) => s + b.weight, 0); 
    let r = Math.random() * total;
    for (let b of BIRDS) {
      r = r - b.weight; 
      if (r <= 0) return b;
    }
    return BIRDS[0];
  };

  function spawnKillEffect(app, x, y, color = 0xff0000){
    const particles = [];

    for(let i=0; i<28; i++){
      const g = new Graphics();
      const size = Math.random() * 4 + 2  // random small circle
      g.circle(0, 0, size)
      g.fill(color);
      g.x = x
      g.y = y
      g.vx = (Math.random() - 0.5) * 12; // faster direction
      g.vy = (Math.random() - 0.5) * 12;
      g.alpha = 1;

      app.stage.addChild(g);
      particles.push(g);
    }

    const update = () =>{
      particles.forEach((p, idx)=> {
        p.x += p.vx
        p.y += p.vy
        p.alpha -= 0.05;
        if(p.alpha <= 0){
          app.stage.removeChild(p);
          particles.splice(idx, 1);
        }
      });

      // cleanup ticker
      if(particles.length === 0){
        app.ticker.remove(update);
      }
    };

    app.ticker.add(update)
  };

  // Calculate speed based on payout (higher payout = faster speed)
  // const getSpeed = (payout) => {
  //   const baseSpeed = 5;
  //   const speedMultiplier = 1 + (payout / 100);
  //   return baseSpeed * speedMultiplier
  // }

  useEffect(() => {
    let mounted = true;
    setDebugInfo("Creating PixiJS application...");

    const app = new Application();

    app.init({
      width: 800,
      height: 500,
      backgroundColor: 0x262626,
    }).then(async () => {
      if (mounted && gameRef.current) {
        gameRef.current.appendChild(app.canvas);
        appRef.current = app;
        setDebugInfo("PixiJS app initialized, loading background and bird assets...");

        try {
          // Load background
          let backgroundTex = null;
          try {
            backgroundTex = await Assets.load({ src: backgroundSrc, parser: 'texture'});
            const backgroundSprite = new Sprite(backgroundTex);
            backgroundSprite.width = app.screen.width;
            backgroundSprite.height = app.screen.height;
            backgroundSprite.anchor.set(0); // Top-left
            app.stage.addChildAt(backgroundSprite, 0);
            setDebugInfo(`Background loaded: ${backgroundSrc}`);
          } catch (error) {
            console.warn(`Failed to load background: ${backgroundSrc}`, error);
            setDebugInfo(`Failed to load background: ${backgroundSrc}. Using fallback color.`);

            // fallback background
            const fallbackBG = new Graphics();
            fallbackBG.rect(0, 0, app.screen.width, app.screen.height);
            fallbackBG.fill(0x2a4b2a); // when fallback show green screen
            app.stage.addChildAt(fallbackBG, 0);
          }

          // Load birds
          const loadPromise = BIRDS.map(bird =>
            Assets.load(bird.src).then(texture => {
              Assets.cache.set(bird.key, texture);
              setDebugInfo(`Loaded Image: ${bird.src}`);
              return true;
            })
            .catch(error => {
              const graphics = new Graphics();
              graphics.circle(0, 0, 30);
              graphics.fill(bird.color);
              // Highlight for visibility
              graphics.stroke({ width: 4, color: 0xff0000});

              const text = new Text({
                text: bird.key,
                style: {
                  fontSize: 14,
                  fill: 0xffffff,
                  stroke: {
                    color: 0x000000,
                    width: 2,
                  },
                  fontWeight: "bold",
                }
              });
              text.anchor.set(0.5);
              text.y = -5


              const container = new Container();
              container.addChild(graphics);
              container.addChild(text)

              // Special graphics for Phoenix
              if (bird.key === "phoenix") {
                graphics.circle(0, 0, 35);
                graphics.fill(0xff5500); // Orange-red for Phoenix
                
                // Add flame effect
                const flame = new Graphics();
                flame.circle(0, -40, 15);
                flame.fill(0xffaa00);
                container.addChild(flame);
              } else {
                graphics.circle(0, 0, 30);
                graphics.fill(bird.color);
              }

              const placeholderTexture = app.renderer.generateTexture(graphics);
              Assets.cache.set(bird.key, placeholderTexture);
              setDebugInfo(`Failed to load ${bird.src}, using bright placeholder`);
              return false;
            })
          );

          const results = await Promise.all(loadPromise);
          const successfulLoads = results.filter(r => r).length;

          setAssetsLoaded(true);
          setDebugInfo(`Assets Loaded! ${successfulLoads}/${BIRDS.length} bird images loaded. Ready to play!`);
        } catch (error) {
          setAssetsLoaded(true);
          setDebugInfo("Error creating assets: " + error.message);
        }
      }
    }).catch(error => {
      setDebugInfo("Error initializing PixiJS: " + error.message);
    });

    return () => {
      mounted = false;
      if (appRef.current) {
        appRef.current.destroy(true, true);
        appRef.current = null;
      }
    };
  }, []);

  const startRound = () => {
    if (inRound || !appRef.current) return;
    setInRound(true);
    setTimeLeft(20);
    setHits(0);
    setDebugInfo("Round started!");

    const app = appRef.current;
    const birds = [];

    // Clear everything except background
    if (app.stage.children.length > 0) {
      const bg = app.stage.children[0];
      app.stage.removeChildren();
      app.stage.addChild(bg);
    }

    // Spawn birds at intervals
    const spawnInterval = setInterval(() => {
      const def = pickBird();
      const texture = Assets.cache.get(def.key);
      if (!texture) {
        setDebugInfo("Texture not found for " + def.key);
        return;
      }
      const sprite = new Sprite(texture);
      sprite.scale.set(def.scale);
      sprite.anchor.set(0.5);
      sprite.x = Math.random() < 0.5 ? -40 : app.screen.width + 40;
      sprite.y = Math.random() * (app.screen.height - 100) + 50;
      
      // const baseSpeed = getSpeed(def.payout);
      sprite.vx = sprite.x < 0 ? def.speed : -def.speed;
      sprite.def = def

      // Enable pointer events
      sprite.eventMode = 'static';
      sprite.cursor = 'crosshair';

      // Set fixed circular hit area (birds are small; so make target area visible)
      sprite.hitArea = new Circle(0, 0, 100);
      sprite.on('pointerdown', () => {
        const isFlop = Math.random() < def.flopChance;
        setHits(h => h + 1);
        const rect = gameRef.current.getBoundingClientRect();

        if(isFlop){
          const flopSound = new Audio("/flop-hit.wav");
          flopSound.volume = 0.8
          flopSound.play();

          setFlopEffect(prev => [
            ...prev,
            { id: Date.now(),
              x: sprite.x + rect.left,
              y: sprite.y + rect.top
            }
          ])
          setDebugInfo(`Oops! ${def.key} was a flop 🪶 (no reward)`);
        }else{
          setBalance(bal => bal + def.payout);
          const hitSound = new Audio("/hit.wav")
          hitSound.volume = 0.6
          hitSound.play()

          setCoinEffects( prev => [
            ...prev,
            { id: Date.now(),
              x: sprite.x + rect.left,
              y: sprite.y + rect.top
            }
          ]);
          setDebugInfo(`Hit ${def.key}! +₹${def.payout}`)
        }
        // spawnKillEffect(app, sprite.x, sprite.y)

        if (app.stage) app.stage.removeChild(sprite);
        const idx = birds.indexOf(sprite);
        if (idx !== -1) birds.splice(idx, 1);
        setDebugInfo(`Hit ${def.key}! +₹${def.payout}`);
      });

      app.stage.addChild(sprite);
      birds.push(sprite);
      setDebugInfo(`Spawned ${def.key} at (${Math.round(sprite.x)}, ${Math.round(sprite.y)})`);
    }, 800);

    // Movement ticker
    const ticker = () => {
      for (let i = birds.length - 1; i >= 0; i--) {
        const b = birds[i];
        b.x += b.vx * app.ticker.deltaTime;
        if (b.x < -60 || b.x > app.screen.width + 60) {
          if (app.stage) app.stage.removeChild(b);
          birds.splice(i, 1);
        }
      }
    };
    app.ticker.add(ticker);

    // Timer
    const timer = setInterval(() => {
      setTimeLeft(t => {
        if (t <= 1) {
          clearInterval(timer);
          clearInterval(spawnInterval);
          app.ticker.remove(ticker);
          setInRound(false);
          setDebugInfo("Round ended!");
          // Clean up birds left
          birds.forEach(b => { if (app.stage) app.stage.removeChild(b); });
          birds.length = 0;
          return 0;
        }
        return t - 1;
      });
    }, 1000);
  };

  return (
    <div style={{ textAlign: "center", fontFamily: 'Arial, sans-serif', padding: '20px' }}>
      <h2 style={{ color: '#4CAF50', marginBottom: '10px' }}>🐦 Shooting Bird Betting Game</h2>
      <div style={{ display: 'flex', justifyContent: 'center', gap: '20px', marginBottom: '20px' }}>
        <div style={{ backgroundColor: '#f5f5f5', padding: '10px', borderRadius: '5px', minWidth: '100px' }}>
          <strong>Balance:</strong> ₹{balance}
        </div>
        <div style={{ backgroundColor: '#f5f5f5', padding: '10px', borderRadius: '5px', minWidth: '100px' }}>
          <strong>Hits:</strong> {hits}
        </div>
        <div style={{ backgroundColor: '#f5f5f5', padding: '10px', borderRadius: '5px', minWidth: '100px' }}>
          <strong>Time Left:</strong> {timeLeft}s
        </div>
      </div>
      
      <button 
        onClick={startRound} 
        disabled={inRound || !assetsLoaded}
        style={{
          padding: '10px 20px',
          fontSize: '16px',
          backgroundColor: inRound ? '#cccccc' : (assetsLoaded ? '#4CAF50' : '#ff9800'),
          color: 'white',
          border: 'none',
          borderRadius: '5px',
          cursor: (inRound || !assetsLoaded) ? 'default' : 'pointer',
          marginBottom: '20px'
        }}
      >
        {!assetsLoaded ? "Loading Assets..." : (inRound ? "Round Running..." : "Start Round")}
      </button>
      
      <div 
        ref={gameRef} 
        style={{ 
          margin: '0 auto', 
          width: '800px', 
          height: '500px', 
          border: '2px solid #4CAF50',
          borderRadius: '5px',
          overflow: 'hidden',
          position: 'relative'
        }} 
      />

      {coinEffects.map(effect => (
        <CoinEffect 
        key={effect.id}
        x={effect.x}
        y={effect.y}
        onComplete={() => 
          setCoinEffects(prev => prev.filter(e => e.id !== effect.id))
        }
        />
      ))}

      { flopEffect.map(effect => (
        <FlopEffect 
        key={effect.id}
        x={effect.x}
        y={effect.y}
        onComplete={() => setFlopEffect(prev => prev.filter(e => e.id !== effect.id))}
        />
      ))}
      
      <div style={{ 
        marginTop: '20px', 
        padding: '10px', 
        backgroundColor: '#f9f9f9', 
        borderRadius: '5px',
        maxWidth: '800px',
        margin: '20px auto',
        textAlign: 'left'
      }}>
        <h3 style={{ margin: '0 0 10px 0', color: '#333' }}>Debug Info:</h3>
        <div style={{ 
          backgroundColor: '#333', 
          color: '#0f0', 
          padding: '10px', 
          borderRadius: '3px',
          fontFamily: 'monospace',
          minHeight: '20px',
          fontSize: '14px'
        }}>
          {debugInfo}
        </div>
      </div>
      
      <div style={{ marginTop: '20px', color: '#666', maxWidth: '800px', margin: '0 auto' }}>
        <h3 style={{ color: '#333' }}>Game Tips:</h3>
        <ul style={{ textAlign: 'left' }}>
          <li>Click directly on a bird to hit it</li>
          <li>All birds have the same hit area size (25px radius)</li>
          <li>Check the debug info to see if a click is registered and rewarded</li>
          <li>Smaller and rarer birds are harder to see but have the same target size</li>
        </ul>
      </div>
    </div>
  );
};

export default BirdShooting;
