package com.gamehub.model;

import org.springframework.data.annotation.Id;
import org.springframework.data.mongodb.core.mapping.Document;
import org.springframework.data.mongodb.core.index.Indexed;
import lombok.Data;
import lombok.NoArgsConstructor;
import lombok.AllArgsConstructor;

import java.time.LocalDateTime;
import java.util.ArrayList;
import java.util.List;

@Data
@NoArgsConstructor
@AllArgsConstructor
@Document(collection = "groups")
public class Group {
    
    @Id
    private String id;
    
    @Indexed(unique = true)
    private String groupCode;  // Unique code like "GAMING2024"
    
    private String name;  // Group name
    
    private String description;
    
    private String createdBy;  // User ID of creator
    
    private LocalDateTime createdAt;
    
    private List<String> memberIds = new ArrayList<>();  // User IDs in group
    
    private List<String> adminIds = new ArrayList<>();  // Admin user IDs
    
    private Integer maxMembers = 50;
    
    private Boolean isPrivate = false;
    
    private Boolean isActive = true;
    
    private String theme = "dark";  // Group theme preference
}
