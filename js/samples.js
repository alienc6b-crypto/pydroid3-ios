/* ==========================================================
   Pydroid 3 Samples Library (Categorized)
   Compatible with both CPython 3.12 (Pyodide) & Offline Engine
   ========================================================== */

window.PYDROID_SAMPLES = [
  {
    category: "Basics",
    items: [
      {
        name: "Hello World",
        file: "hello_world.py",
        desc: "Classic Python 3 greeting & f-strings",
        code: `# Welcome to Pydroid 3 for iOS!
name = input("What is your name? ")
if not name:
    name = "Developer"

print(f"Hello, {name}!")
print("Welcome to Python 3 on iPhone 🚀")

nums = [x ** 2 for x in range(1, 6)]
print("Squares:", nums)
print("Sum:", sum(nums))
`
      },
      {
        name: "Interactive Calculator",
        file: "calculator.py",
        desc: "Simple arithmetic calculator with user input",
        code: `# Simple Pydroid 3 Calculator
print("=== Python Calculator ===")
a = float(input("Enter first number: "))
op = input("Operation (+, -, *, /, **): ").strip()
b = float(input("Enter second number: "))

if op == "+":
    res = a + b
elif op == "-":
    res = a - b
elif op == "*":
    res = a * b
elif op == "/":
    res = "Error: division by zero" if b == 0 else a / b
elif op == "**":
    res = a ** b
else:
    res = f"Unknown operator: {op}"

print(f"Result: {a} {op} {b} = {res}")
`
      },
      {
        name: "Multiplication Table",
        file: "mult_table.py",
        desc: "Nested loops formatting practice",
        code: `# Multiplication Table
n = 10
for i in range(1, n + 1):
    row = ""
    for j in range(1, n + 1):
        val = str(i * j)
        row += val.rjust(4)
    print(row)
`
      }
    ]
  },
  {
    category: "Algorithms",
    items: [
      {
        name: "Fibonacci Sequence",
        file: "fibonacci.py",
        desc: "Iterative & golden ratio approximation",
        code: `# Fibonacci Sequence
def fibonacci(n):
    seq = []
    a, b = 0, 1
    for _ in range(n):
        seq.append(a)
        a, b = b, a + b
    return seq

fib = fibonacci(15)
print("First 15 Fibonacci numbers:")
print(fib)
ratio = fib[-1] / fib[-2]
print(f"Golden ratio approx: {ratio:.6f}")
`
      },
      {
        name: "Prime Sieve",
        file: "primes.py",
        desc: "Sieve of Eratosthenes up to 100",
        code: `# Prime numbers up to 100
def find_primes(limit):
    primes = []
    for num in range(2, limit + 1):
        is_prime = True
        for d in range(2, int(num ** 0.5) + 1):
            if num % d == 0:
                is_prime = False
                break
        if is_prime:
            primes.append(num)
    return primes

p = find_primes(100)
print(f"Found {len(p)} primes <= 100:")
print(p)
`
      },
      {
        name: "Sorting Benchmark",
        file: "quicksort.py",
        desc: "Recursive QuickSort algorithm",
        code: `# Recursive QuickSort
import random

def quicksort(arr):
    if len(arr) <= 1:
        return arr
    pivot = arr[len(arr) // 2]
    left = [x for x in arr if x < pivot]
    mid = [x for x in arr if x == pivot]
    right = [x for x in arr if x > pivot]
    return quicksort(left) + mid + quicksort(right)

data = [random.randint(1, 99) for _ in range(12)]
print("Original:", data)
print("Sorted:  ", quicksort(data))
`
      }
    ]
  },
  {
    category: "OOP & Data",
    items: [
      {
        name: "Bank Account Class",
        file: "bank_oop.py",
        desc: "Classes, methods, __str__ & exceptions",
        code: `# Object-Oriented Programming Example
class BankAccount:
    def __init__(self, owner, balance=0):
        self.owner = owner
        self.balance = balance
        self.history = []

    def deposit(self, amount):
        self.balance += amount
        self.history.append(f"+{amount}")
        return self.balance

    def withdraw(self, amount):
        if amount > self.balance:
            print("Insufficient funds!")
            return False
        self.balance -= amount
        self.history.append(f"-{amount}")
        return True

    def __str__(self):
        return f"Account({self.owner}: \${self.balance:.2f})"

acc = BankAccount("Ali", 150)
acc.deposit(75)
acc.withdraw(40)
acc.withdraw(500)
print(acc)
print("History:", acc.history)
`
      },
      {
        name: "JSON & Dict Analyzer",
        file: "json_demo.py",
        desc: "Working with dictionaries & json module",
        code: `import json

student = {
    "name": "Sara",
    "track": "Computer Science",
    "scores": [94, 88, 97, 91, 95]
}

avg = sum(student["scores"]) / len(student["scores"])
student["average"] = round(avg, 2)

encoded = json.dumps(student, indent=2)
print("JSON Output:")
print(encoded)

decoded = json.loads(encoded)
print(f"\\nTop score: {max(decoded['scores'])}")
`
      }
    ]
  },
  {
    category: "Math & Science",
    items: [
      {
        name: "Statistics Summary",
        file: "stats_demo.py",
        desc: "Mean, median, std dev with math/statistics",
        code: `import statistics
import math

scores = [72, 85, 90, 91, 78, 88, 95, 84, 79, 92]
print("Data:", scores)
print("Count:", len(scores))
print("Mean:", round(statistics.mean(scores), 2))
print("Median:", statistics.median(scores))
print("Std Dev:", round(statistics.stdev(scores), 2))
print("pi =", round(math.pi, 6), "| e =", round(math.e, 6))
print("sqrt(144) =", math.sqrt(144))
`
      },
      {
        name: "Quadratic Solver",
        file: "quadratic.py",
        desc: "Solve ax² + bx + c = 0",
        code: `import math

def solve(a, b, c):
    d = b ** 2 - 4 * a * c
    print(f"Equation: {a}x² + {b}x + {c} = 0")
    print(f"Discriminant: {d}")
    if d > 0:
        x1 = (-b + math.sqrt(d)) / (2 * a)
        x2 = (-b - math.sqrt(d)) / (2 * a)
        print(f"Two real roots: x1 = {x1:.3f}, x2 = {x2:.3f}")
    elif d == 0:
        x = -b / (2 * a)
        print(f"One root: x = {x:.3f}")
    else:
        real = -b / (2 * a)
        imag = math.sqrt(-d) / (2 * a)
        print(f"Complex roots: {real:.3f} ± {imag:.3f}i")

solve(1, -5, 6)
print("---")
solve(1, 2, 5)
`
      }
    ]
  },
  {
    category: "Turtle Graphics",
    items: [
      {
        name: "Rainbow Spiral",
        file: "turtle_spiral.py",
        desc: "Classic colorful Pydroid 3 Turtle spiral",
        code: `import turtle

t = turtle.Turtle()
t.speed(0)
turtle.bgcolor("#111318")
colors = ["#ff5252", "#ffc107", "#69f0ae", "#40c4ff", "#e040fb", "#ffab40"]

for i in range(90):
    t.pencolor(colors[i % 6])
    t.forward(i * 2.1)
    t.right(59)

turtle.done()
`
      },
      {
        name: "Geometric Starburst",
        file: "turtle_star.py",
        desc: "Rotating golden polygon geometry",
        code: `import turtle

t = turtle.Turtle()
turtle.bgcolor("#0d1b2a")
t.pencolor("#ffc107")
t.pensize(2)

for j in range(18):
    for i in range(4):
        t.forward(95)
        t.right(90)
    t.right(20)

turtle.done()
`
      }
    ]
  },
  {
    category: "Matplotlib Charts",
    items: [
      {
        name: "Line Plot (Sine & Cosine)",
        file: "plot_trig.py",
        desc: "Crisp Matplotlib line chart right in console",
        code: `import matplotlib.pyplot as plt
import math

xs = [i * 0.25 for i in range(0, 32)]
sin_y = [math.sin(x) for x in xs]
cos_y = [math.cos(x) for x in xs]

plt.title("Sine & Cosine Waves")
plt.xlabel("x (radians)")
plt.ylabel("value")
plt.plot(xs, sin_y, label="sin(x)", color="#1e88e5")
plt.plot(xs, cos_y, label="cos(x)", color="#ffc107")
plt.legend()
plt.show()
`
      },
      {
        name: "Bar Chart",
        file: "plot_bar.py",
        desc: "Language popularity bar visualization",
        code: `import matplotlib.pyplot as plt

langs = ["Python", "JS", "TypeScript", "Swift", "Rust", "Go"]
scores = [98, 86, 79, 68, 72, 65]

plt.title("Developer Interest 2026")
plt.ylabel("Index Score")
plt.bar(langs, scores, color="#3776ab")
plt.show()
`
      }
    ]
  },
  {
    category: "Tkinter GUI",
    items: [
      {
        name: "Tkinter Hello Window",
        file: "tk_hello.py",
        desc: "Preview GUI widgets directly in Pydroid 3",
        code: `import tkinter as tk

root = tk.Tk()
root.title("Pydroid 3 GUI Demo")

label = tk.Label(root, text="Welcome to Tkinter on iPhone!")
label.pack()

entry = tk.Entry(root, placeholder="Enter your name...")
entry.pack()

btn = tk.Button(root, text="Say Hello")
btn.pack()

root.mainloop()
`
      }
    ]
  },
  {
    category: "Games & Interactive",
    items: [
      {
        name: "Number Guessing Game",
        file: "guess_game.py",
        desc: "Interactive input() game in console",
        code: `import random

secret = random.randint(1, 20)
print("=== Guess the Number (1-20) ===")
tries = 0

while tries < 5:
    raw = input(f"Attempt {tries + 1}/5 - Your guess: ")
    if not raw.isdigit():
        print("Please enter a valid number!")
        continue
    guess = int(raw)
    tries += 1
    if guess == secret:
        print(f"🎉 Correct! You got it in {tries} tries!")
        break
    elif guess < secret:
        print("Too low! Try higher.")
    else:
        print("Too high! Try lower.")
else:
    print(f"Game over! The number was {secret}.")
`
      }
    ]
  }
];
