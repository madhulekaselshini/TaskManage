"use client";
import { useState } from "react";
export default function Home() {
  const [tasks, setTasks] = useState([
  {
    title: "Complete React learning",
    status: "In Progress"
  },
  {
    title: "Design project dashboard",
    status: "Pending"
  },
  {
    title: "Prepare project documentation",
    status: "Completed"
  }
]);
  const [taskInput, setTaskInput] = useState("");
  function addTask() {
  if (taskInput.trim() === "") {
    return;
  }
setTasks([...tasks, {
  title: taskInput,
  status: "Pending"
}]);

  setTaskInput("");
}

function deleteTask(index) {
  const updatedTasks = tasks.filter(
    (task, i) => i !== index
  );

  setTasks(updatedTasks);
}



function editTask(index) {
  const newTitle = prompt("Enter the updated task name:");

  if (newTitle === null || newTitle.trim() === "") {
    return;
  }

  const updatedTasks = [...tasks];

  updatedTasks[index].title = newTitle;

  setTasks(updatedTasks);
}
  return (
    <div className="flex min-h-screen">

      {/* Sidebar */}
      <aside className="w-64 bg-slate-900 text-white p-5">
        <h1 className="text-2xl font-bold">
          TaskManage
        </h1>

        <nav className="mt-10">
          <p>Dashboard</p>
          <p>My Tasks</p>
          <p>Completed</p>
        </nav>
      </aside>

      {/* Main Content */}
      <main className="flex-1 bg-slate-100 p-8">
        <h2 className="text-3xl font-bold">
          Dashboard
        </h2>

<div className="mt-6 flex gap-3">
  <input
    type="text"
    placeholder="Enter a new task"
    value={taskInput}
    onChange={(e) => setTaskInput(e.target.value)}
    className="border p-3 rounded-lg flex-1"
  />

  <button
  onClick={addTask}
  className="bg-blue-600 text-white px-5 rounded-lg"
>
  Add Task
</button>
</div>




        <p className="mt-2 text-gray-600">
          Welcome to your task management system!
        </p>
        <div className="grid grid-cols-3 gap-6 mt-8">

  <div className="bg-white p-6 rounded-xl shadow">
    <h3 className="text-gray-500">Total Tasks</h3>
    <p className="text-3xl font-bold mt-2">{tasks.length}</p>
  </div>
<div className="bg-white p-6 rounded-xl shadow">
  <h3 className="text-gray-500">Pending</h3>

  <p className="text-3xl font-bold mt-2">
    {tasks.filter((task) => task.status === "Pending").length}
  </p>
</div>

 <div className="bg-white p-6 rounded-xl shadow">
  <h3 className="text-gray-500">Completed</h3>

  <p className="text-3xl font-bold mt-2">
    {tasks.filter((task) => task.status === "Completed").length}
  </p>
</div>

</div>
{/* Task List */}
<div className="mt-10">

  <h2 className="text-2xl font-bold mb-5">
    My Tasks
  </h2>
{tasks.map((task, index) => (
  <div
    key={index}
    className="bg-white p-5 rounded-xl shadow mb-4 flex justify-between items-center"
  >
   <h3 className="font-semibold">
  {task.title}
</h3>

<select
  value={task.status}
  onChange={(e) => {
    const updatedTasks = [...tasks];

    updatedTasks[index].status = e.target.value;

    setTasks(updatedTasks);
  }}
  className="border rounded p-2 mt-2"
>
  <option value="Pending">Pending</option>
  <option value="In Progress">In Progress</option>
  <option value="Completed">Completed</option>
</select>
    <button
      onClick={() => deleteTask(index)}
      className="bg-red-500 text-white px-4 py-2 rounded-lg"
    >
      Delete
    </button>

  </div>
))}
  

</div>
      </main>

    </div>
  );
}
