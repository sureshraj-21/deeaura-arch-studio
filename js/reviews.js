/*
  ===== Client reviews shown on the website =====

  When a client submits a review, it arrives on the studio WhatsApp.
  To publish it, copy the details into a new block at the TOP of this list:

    {
      name: "Client name",
      project: "3 BHK",
      city: "Avadi",
      rating: 5,
      text: "What the client wrote."
    },

  Save the file and refresh the website. Delete a block to remove a review.

  NOTE: The 4 reviews below are SAMPLES. Delete them once you have real reviews.
*/
window.REVIEWS = [
  {
    name: "Sample Client",
    project: "3 BHK",
    city: "Chennai",
    rating: 5,
    text: "They understood exactly what we wanted, even when we couldn't put it into words. Our home finally feels like ours."
  },
  {
    name: "Sample Client",
    project: "Villa",
    city: "Avadi",
    rating: 5,
    text: "The 3D views made every decision easy. What we saw on screen is exactly what we got."
  },
  {
    name: "Sample Client",
    project: "2 BHK",
    city: "Ambattur",
    rating: 5,
    text: "Handed over on time, with zero surprises in the bill. The kitchen is the highlight of our home."
  },
  {
    name: "Sample Client",
    project: "Renovation",
    city: "Anna Nagar",
    rating: 4,
    text: "Our designer was patient with every change we asked for. Truly stress-free from start to finish."
  }
];
