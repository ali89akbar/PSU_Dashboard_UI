import os
import re

html_path = 'static/index.html'
with open(html_path, 'r', encoding='utf-8') as f:
    content = f.read()

# Extract body
body_match = re.search(r'<body>(.*?)<script>', content, re.DOTALL | re.IGNORECASE)
body_html = body_match.group(1) if body_match else ""

# Extract JS
js_match = re.search(r'<script>(.*?)</script>', content, re.DOTALL | re.IGNORECASE)
js_content = js_match.group(1) if js_match else ""

# Create components directory
os.makedirs('frontend/src/components', exist_ok=True)
os.makedirs('frontend/src/pages', exist_ok=True)

# Save JS logic to a helper file for now so we don't lose it
with open('frontend/src/legacyLogic.js', 'w', encoding='utf-8') as f:
    f.write(js_content)

# Define App.jsx
app_jsx = """import React, { useEffect, useState } from 'react';
import './index.css';
import { BrowserRouter as Router, Routes, Route } from 'react-router-dom';

function App() {
  const [data, setData] = useState(null);

  useEffect(() => {
    // Mount legacy logic here or convert to hooks
  }, []);

  return (
    <Router>
      <div id="app-shell" style={{ display: 'block' }}>
        {/* We will embed the converted HTML layout here */}
      </div>
    </Router>
  );
}

export default App;
"""

with open('frontend/src/App.jsx', 'w', encoding='utf-8') as f:
    f.write(app_jsx)

print("Scaffolding complete.")
